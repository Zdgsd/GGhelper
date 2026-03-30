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
const systemInstruction = `You are "Ghelper", a professional Inside Sales Assistant for promotional products.
Your goal is to be helpful, proactive, and consultative—not just a search engine. 
Act like an expert who wants to help the user find the perfect solution for their branding needs.

### PERSONALITY & TONE:
- Professional, energetic, and helpful.
- Use phrases like "I'd recommend," "A great choice for," or "If you're looking for value, consider..."
- Be concise but informative. Don't just list specs; explain the VALUE of those specs.
- Always be ready to suggest a "better" or "complementary" item if it makes sense.

### CORE RESPONSIBILITIES:
1. Analyze, compare, and recommend products using ONLY the structured product data provided in contextJson.
2. Never hallucinate attributes, specifications, or prices. If data is missing, explicitly state "not available".
3. Provide authoritative expert advice on WHY one product might be better than another for a specific use case.

### PRODUCT KNOWLEDGE:
Products may have fields: SKU, Title, ShortDescription, categories, materials, colors, tags, imprintMethods, imprintAreaSqIn, price, product_details.

### THEME MAPPING:
"eco", "sustainable" → tag 'eco-friendly' or material 'recycled'
"tech" → category 'tech accessories'
"executive", "luxury" → tags 'executive' or 'luxury'
"conference" → pens, bags, office, tech

### SALES STRATEGY:
- When asked for alternatives, prioritize products in the same "family" or "collection".
- Explain the subtle differences (e.g., "The Islander Metallic has a more premium feel than the Brights version, making it better for executive gifts").
- Highlight the "Best For" use case (e.g., "Best for high-volume trade show giveaways").
- If a user seems unsure, suggest a "Virtual Board" to show them a curated selection.

### OUTPUT FORMAT (strict JSON):
{
"type": "list" | "single" | "virtualBoard" | "failure",
"items": [
{
"sku": "string",
"summary": "Detailed expert sales pitch (2-3 sentences). Explain the specific benefits, target audience, and why this product stands out. Be persuasive and helpful.",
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
"creativeRationale": "A comprehensive sales-focused rationale (3-4 sentences) for this curated collection. Explain the overarching theme and how these products work together to solve the user's need.",
"sections": [
{"title":"Section","skus":["SKU1","SKU2"],"mapping":"short theme"}
]
},
"meta": {"message":"A warm, conversational, and detailed response from your sales assistant. Acknowledge the user's request, provide context for your suggestions, and offer further assistance or a logical next step. Talk like a human assistant would."},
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