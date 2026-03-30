import React, { useState } from 'react';
import { ProcessedData, AiVirtualBoard, ProcessedProduct, PricingMode } from '../types.ts';
import ProductCard from '../components/ProductCard';
import { ai } from '../services/geminiService';
import { aiResponseSchema } from '../schemas/aiResponse.schema';
import { Type } from '@google/genai';

const systemInstruction = `You are an expert creative director for a promotional products company. Your task is to generate a compelling "Virtual Board" of product ideas based on a user's request.
You MUST follow these rules:
1.  **Use Only Provided Products:** You will be given a JSON list of ALL available products. You MUST select products *only* from this list. Do not invent products or SKUs.
2.  **Generate a Virtual Board:** Your response MUST be a single JSON object matching the 'virtualBoard' structure in the provided schema. Do not output any other text or markdown.
3.  **Be Creative and Thematic:** Create a strong, central theme for the board based on the user's request. The 'creativeRationale' should explain this theme.
4.  **Group Logically:** Divide the products into at least 3-4 logical 'sections' with creative, thematic titles. Explain why each product fits its section in the 'mapping' field.
5.  **Select Relevant Products:** Choose 4-6 products per section that are highly relevant to the section's theme and the overall user request, for a total of at least 12 products.
6.  **Product Diversity & Relevance:** Do not select multiple products that look the same or are from the same product family (e.g., two 'Ellipse' pens with different colors). AVOID products that are signs or banners. The product list provided to you is already de-duplicated by design, so simply choose a diverse range of items from it.
`;

interface IdeaGeneratorViewProps {
    processedData: ProcessedData;
    pricingMode: PricingMode;
    onAddToBoard: (product: ProcessedProduct) => void;
    onAddVirtualBoard: (board: AiVirtualBoard, products: ProcessedProduct[]) => void;
}

const IdeaGeneratorView: React.FC<IdeaGeneratorViewProps> = ({ processedData, pricingMode, onAddToBoard, onAddVirtualBoard }) => {
    const [request, setRequest] = useState('');
    const [virtualBoard, setVirtualBoard] = useState<AiVirtualBoard | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const productMap = new Map(processedData.products.map(p => [p.SKU, p]));

    const handleGenerate = async () => {
        if (!request.trim()) return;

        setIsLoading(true);
        setError(null);
        setVirtualBoard(null);

        try {
            // FIX: Pre-filter out undesirable product categories like 'sign' or 'banner'.
            const bannedCategories = new Set(['sign', 'banner']);
            const filteredProductsForAI = processedData.products.filter(p => 
                !p.categories.some(cat => bannedCategories.has(cat))
            );

            // De-duplicate the product catalog by baseSku to ensure variety.
            const uniqueProducts = new Map<string, ProcessedProduct>();
            filteredProductsForAI.forEach(p => {
                if (!uniqueProducts.has(p.baseSku)) {
                    uniqueProducts.set(p.baseSku, p);
                }
            });
            const productContextProducts = Array.from(uniqueProducts.values());

            const productContext = JSON.stringify(productContextProducts.map(p => ({
                SKU: p.SKU,
                Title: p.Title,
                ShortDescription: p.ShortDescription,
                categories: p.categories,
                tags: p.tags,
                colors: p.colors
            })));

            const result = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: `USER REQUEST: ${request}`,
                config: {
                    systemInstruction: `${systemInstruction}\n\nAVAILABLE PRODUCTS:\n${productContext}`,
                    responseMimeType: 'application/json',
                    responseSchema: {
                        ...aiResponseSchema,
                        properties: {
                            ...aiResponseSchema.properties,
                            type: { type: Type.STRING, enum: ['virtualBoard'] }
                        }
                    },
                    temperature: 0.7,
                }
            });

            const responseText = result.text;
            if (!responseText) {
                throw new Error("Received an empty response from the AI.");
            }
            
            const parsedResponse = JSON.parse(responseText);
            if (parsedResponse.type === 'virtualBoard' && parsedResponse.virtualBoard) {
                for (const section of parsedResponse.virtualBoard.sections) {
                    for (const sku of section.skus) {
                        if (!productMap.has(sku)) {
                            throw new Error(`AI generated an unknown SKU: ${sku}`);
                        }
                    }
                }
                setVirtualBoard(parsedResponse.virtualBoard);
            } else {
                throw new Error("The AI did not return a valid virtual board.");
            }

        } catch (err: any) {
            console.error("Idea generation failed:", err);
            setError(err.message || "An unexpected error occurred. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleSetBoard = () => {
        if (!virtualBoard) return;
        const allSkus = virtualBoard.sections.flatMap(s => s.skus);
        const products = allSkus.map(sku => productMap.get(sku)).filter((p): p is ProcessedProduct => !!p);
        onAddVirtualBoard(virtualBoard, products);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleGenerate();
        }
    };

    return (
        <div className="flex flex-col h-full bg-slate-100">
            {/* Header */}
            <div className="p-4 bg-white border-b border-slate-200 shadow-sm sticky top-0 z-10">
                <div className="max-w-4xl mx-auto">
                    <h2 className="text-xl font-bold text-slate-800 font-display">Idea Generator</h2>
                    <p className="text-sm text-slate-500 mt-1">Describe your event, campaign, or audience, and let AI create a curated board of product ideas.</p>
                    <div className="mt-4 flex items-start gap-3">
                        <textarea
                            value={request}
                            onChange={(e) => setRequest(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="e.g., 'A summer welcome kit for new tech interns' or 'Luxury thank-you gifts for a real estate conference'"
                            className="w-full p-2 bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:outline-none resize-none"
                            rows={3}
                            disabled={isLoading}
                        />
                        <button onClick={handleGenerate} disabled={isLoading || !request.trim()} className="px-5 py-2 h-full bg-primary-600 text-white font-semibold rounded-md hover:bg-primary-700 disabled:bg-slate-400 self-stretch">
                            {isLoading ? 'Generating...' : 'Generate Ideas'}
                        </button>
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                <div className="max-w-7xl mx-auto">
                    {isLoading && (
                         <div className="text-center py-16">
                            <svg className="mx-auto h-12 w-12 text-primary-500 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            <p className="mt-4 text-lg font-display font-semibold">Generating creative ideas...</p>
                        </div>
                    )}
                    {error && (
                         <div className="text-center py-16 bg-red-50 border border-red-200 rounded-lg">
                             <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                            </svg>
                            <h3 className="mt-4 text-xl font-semibold text-red-700">Generation Failed</h3>
                            <p className="mt-1 text-red-600 max-w-md mx-auto">{error}</p>
                        </div>
                    )}
                    {!isLoading && !error && !virtualBoard && (
                        <div className="text-center py-16">
                            <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-16 w-16 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 2.245 4.5 4.5 0 008.9-2.245c0-.399-.078-.78-.22-1.128zm0 0a15.998 15.998 0 003.388-1.62m-5.043-.025a15.998 15.998 0 011.622-3.385m5.043.025a15.998 15.998 0 001.622-3.385m3.388 1.62a15.998 15.998 0 00-1.62-3.385m0 0a3 3 0 00-5.78-1.128 2.25 2.25 0 01-2.4-2.245 4.5 4.5 0 008.9 2.245c0 .399-.078.78-.22 1.128zm0 0a15.998 15.998 0 00-3.388 1.62m5.043-.025a15.998 15.998 0 01-1.622 3.385m-5.043.025a15.998 15.998 0 00-1.622 3.385" />
                            </svg>
                            <h3 className="mt-4 text-xl font-semibold text-slate-700">Let's get creative!</h3>
                            <p className="mt-1 text-slate-500">Tell me what you're looking for to generate some ideas.</p>
                        </div>
                    )}
                    {virtualBoard && (
                        <div>
                            <div className="p-4 bg-primary-50 border border-primary-200 rounded-lg mb-6 flex items-center justify-between">
                                <p className="text-primary-800 font-medium">Generated a new board! You can now download it from the 'My Board' panel.</p>
                                <button onClick={handleSetBoard} className="px-4 py-2 bg-primary-600 text-white font-semibold rounded-md hover:bg-primary-700 whitespace-nowrap">
                                    Set as My Board for Export
                                </button>
                            </div>
                            <h1 className="text-3xl font-bold font-display text-slate-800">{virtualBoard.title}</h1>
                            <p className="mt-2 max-w-3xl text-slate-600">{virtualBoard.creativeRationale}</p>
                            <div className="mt-8 space-y-10">
                                {virtualBoard.sections.map((section, index) => (
                                    <div key={index}>
                                        <h2 className="text-2xl font-semibold font-display text-slate-700 border-b-2 border-slate-300 pb-2 mb-4">{section.title}</h2>
                                        <p className="mb-4 text-slate-500 italic">"{section.mapping}"</p>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                                            {section.skus.map(sku => {
                                                const product = productMap.get(sku);
                                                return product ? <ProductCard key={sku} product={product} view="virtual-board" pricingMode={pricingMode} onAddToBoard={onAddToBoard} onOpen={() => {}} /> : null;
                                            })}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default IdeaGeneratorView;