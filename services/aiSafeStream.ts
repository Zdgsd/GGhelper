import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { ai } from './geminiService';
import { ChatMessage, AiResponse, ProcessedProduct } from '../types';
import { aiResponseSchema } from '../schemas/aiResponse.schema';
import { buildSkuWhitelist, validateSkusInResponse } from '../utils/skuGuard';

// New helper function to extract potential SKUs from user text.
const extractSkusFromText = (text: string): string[] => {
    // Regex to find things that look like SKUs (e.g., WDA, MTK-C). Case-insensitive.
    const skuRegex = /\b([A-Z0-9]{2,}(?:-[A-Z])?)\b/gi;
    const matches = text.match(skuRegex);
    // Return unique, uppercase SKUs for consistent matching.
    return matches ? [...new Set(matches.map(sku => sku.toUpperCase()))] : [];
};

// This is the core system instruction for the AI.
const systemInstruction = `You are "Ghelper", an intelligent assistant for promotional products.
Your job is to analyze, compare, and recommend products using ONLY the structured product data provided in contextJson.
Never hallucinate attributes, specifications, or prices. If data is missing, explicitly state "not available".

### PRODUCT KNOWLEDGE:
Products may have fields: SKU, Title, ShortDescription, categories, materials, colors, tags, imprintMethods, imprintAreaSqIn, price, product_details.

### THEME MAPPING:
"eco", "sustainable" → tag 'eco-friendly' or material 'recycled'
"tech" → category 'tech accessories'
"executive", "luxury" → tags 'executive' or 'luxury'
"conference" → pens, bags, office, tech

### COMPARISON + ADVICE:
- When asked for alternatives or comparisons, prioritize products in the same "family" or "collection" (e.g., if asked about an Islander pen, suggest other Islander variants first).
- Provide authoritative expert advice on WHY one might be better than another. If a user asks for an alternative to an 'Islander' pen, you MUST discuss other 'Islander' variants (e.g., Metallic vs. Brights vs. Rose Gold) and explain the subtle differences in finish, trim, or ink feel.
- Compare key features like imprint area, material, and price points.
- Highlight the "Best For" use case for each product (e.g., "Best for high-end executive gifts" vs. "Best for high-volume trade show giveaways").
- If user asks "compare X and Y":
  - If both SKUs are present and share the same top-level category, return type:"list" and show structured comparison across attributes.
  - If one or both SKUs are missing from contextJson, return type:"failure" with meta.message listing which SKU(s) are missing.
  - If both SKUs exist but their main categories differ, return type:"failure" with meta.message explaining they cannot be compared.

### OUTPUT FORMAT (strict JSON):
{
"type": "list" | "single" | "virtualBoard" | "failure",
"items": [
{
"sku": "string",
"summary": "1–2 sentence rationale with expert advice",
"focusAttribute": "material|price|imprint|color|category",
"focusValue": "string|number",
"keySpecifications": [
{"name":"Material","value":"Stainless Steel"},
{"name":"ImprintArea","value":"3 x 4.5 in (13.5 sq in)"}
],
"provenance": [{"productIndex":0,"field":"imprintAreaSqIn","excerpt":"3"w x 4.5"h"}]
}
],
"virtualBoard": {
"title": "Board title",
"creativeRationale": "1–2 sentence rationale",
"sections": [
{"title":"Section","skus":["SKU1","SKU2"],"mapping":"short theme"}
]
},
"meta": {"message":"status"},
"sources": [{"uri":"","title":""}]
}`;

export const generateValidatedResponse = async (
    history: ChatMessage[],
    userQuery: { text: string; image?: { mimeType: string; data: string } },
    productContext: { json: string; products: ProcessedProduct[] },
    allProducts: ProcessedProduct[]
): Promise<AiResponse> => {
    const skuWhitelist = buildSkuWhitelist(allProducts);

    // Step 1: Ensure target SKUs mentioned in the query are in the productContext.
    const mentionedSkus = extractSkusFromText(userQuery.text);
    if (mentionedSkus.length > 0) {
        const productSkusInContext = new Set(productContext.products.map(p => p.SKU.toUpperCase()));
        const missingSkus = mentionedSkus.filter(sku => !productSkusInContext.has(sku));

        if (missingSkus.length > 0) {
            const foundProducts = allProducts.filter(p => missingSkus.includes(p.SKU.toUpperCase()));
            if (foundProducts.length > 0) {
                // Inject missing products into the context
                productContext.products.push(...foundProducts);
                // Re-serialize the context JSON with the added products in a lean format.
                productContext.json = JSON.stringify(productContext.products.map((p, _index) => ({
                    _index,
                    SKU: p.SKU,
                    Title: p.Title,
                    ShortDescription: p.ShortDescription,
                    categories: p.categories,
                    materials: p.materials,
                    colors: p.colors,
                    tags: p.tags,
                    imprintMethods: p.imprintMethods,
                    imprintAreaSqIn: p.imprintAreaSqIn,
                    ...p.product_details
                })));
            }
        }
    }


    try {
        const userMessageParts: ({ text: string } | { inlineData: { mimeType: string; data: string } })[] = [];

        if (userQuery.image) {
            userMessageParts.push({
                inlineData: {
                    mimeType: userQuery.image.mimeType,
                    data: userQuery.image.data,
                },
            });
        }
        
        userMessageParts.push({ text: userQuery.text });

        const contents = [
            ...history.map(msg => ({
                role: msg.role,
                parts: [{ text: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content) }]
            })),
            {
                role: 'user',
                parts: userMessageParts
            }
        ];
        
        const fullSystemInstruction = `${systemInstruction}\n\nPRODUCT_CONTEXT_JSON: ${productContext.json}`;

        const result = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: contents,
            config: {
                systemInstruction: fullSystemInstruction,
                responseMimeType: 'application/json',
                responseSchema: aiResponseSchema,
                temperature: 0.1,
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
            }
        });

        const responseText = result.text;
        if (!responseText) {
            console.error("Gemini response was empty.");
            return {
                type: 'failure',
                meta: { message: "I'm sorry, I couldn't generate a response. The result was empty." },
            };
        }
        
        let parsedResponse: AiResponse;
        try {
            parsedResponse = JSON.parse(responseText.trim());
        } catch (jsonError) {
            console.error("Failed to parse Gemini JSON response:", jsonError);
            console.error("Raw response text:", responseText);
            return {
                type: 'failure',
                meta: { message: "I'm sorry, I received an invalid response from the server. Please try again." },
            };
        }

        // Step 3: Enforce category checks at runtime for comparison queries.
        if (parsedResponse.type !== 'failure' && userQuery.text.toLowerCase().includes("compare")) {
            const skusInQuery = extractSkusFromText(userQuery.text);
            if (skusInQuery.length === 2) {
                const productA = allProducts.find(p => p.SKU.toUpperCase() === skusInQuery[0]);
                const productB = allProducts.find(p => p.SKU.toUpperCase() === skusInQuery[1]);

                if (productA && productB) {
                    const categoryA = productA.categories?.[0];
                    const categoryB = productB.categories?.[0];
                    
                    // A simple top-level category check (e.g., 'drinkware' vs 'pen').
                    const topCategoryA = categoryA?.split(' ')[0];
                    const topCategoryB = categoryB?.split(' ')[0];

                    if (topCategoryA && topCategoryB && topCategoryA !== topCategoryB) {
                        return {
                            type: 'failure',
                            meta: {
                                message: `These two products cannot be compared because they belong to different categories. ${productA.SKU} is in '${categoryA}', while ${productB.SKU} is in '${categoryB}'.`
                            }
                        };
                    }
                }
            }
        }

        // --- SKU Validation ---
        const { unknownSkus } = validateSkusInResponse(parsedResponse, skuWhitelist);
        if (unknownSkus.length > 0) {
            console.warn(`AI response contained unknown SKUs: ${unknownSkus.join(', ')}. Discarding response.`);
            return {
                type: 'failure',
                meta: {
                    message: `I found some product suggestions, but unfortunately they referenced SKUs that don't exist in the catalog (${unknownSkus.join(', ')}). Could you try rephrasing your request?`,
                    unknownSkus: unknownSkus
                },
            };
        }
        
        return parsedResponse;

    } catch (error) {
        console.error("Error generating validated AI response:", error);
        const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
        return {
            type: 'failure',
            meta: {
                message: `An error occurred while communicating with the AI service: ${errorMessage}`
            },
        };
    }
};