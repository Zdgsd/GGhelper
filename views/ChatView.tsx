import React from 'react';
import { useState, useEffect, useRef } from 'react';
import { ChatMessage, ProcessedData, ProcessedProduct, AiResponse, RefineFilter, ComparisonFilter, KeywordFilter, AiVirtualBoard, PricingMode } from '../types.ts';
import ChatInput from '../components/ChatInput';
import ChatMessageComponent from '../components/ChatMessage';
import ExamplePrompts from '../components/ExamplePrompts';
import { generateValidatedResponse } from '../services/aiSafeStream.ts';
import { singularize, escapeRegExp, parseRefineQuery } from '../services/stringUtils.ts';
import { findSimilarProducts } from '../services/productSimilarityService.ts';
import { findProductMatches } from '../services/productFinderService.ts';

interface ChatViewProps {
    processedData: ProcessedData;
    pricingMode: PricingMode;
    onAddToBoard: (product: ProcessedProduct) => void;
    onAddVirtualBoard: (board: AiVirtualBoard, products: ProcessedProduct[]) => void;
}

const STOP_WORDS = new Set(['a', 'an', 'the', 'is', 'are', 'in', 'on', 'for', 'with', 'of', 'and', 'or', 'show', 'me', 'list', 'find', 'get', 'some', 'any', 'what', 'which', 'who', 'please', 'can', 'you', 'about', 'ideas', 'products', 'suggest', 'give', '10', 'create', 'virtual', 'board', 'alternative', 'alternatives', 'similar', 'instead', 'stock']);
const MAX_CANDIDATE_PRODUCTS = 20;

const THEME_TO_ATTRIBUTE_MAP: Record<string, { tags?: string[]; colors?: string[]; categories?: string[] }> = {
    'breast cancer': { colors: ['pink'] },
    'awareness': { colors: ['pink'] },
    'construction': { tags: ['construction'], colors: ['yellow', 'orange'] },
    'tech': { categories: ['tech accessories'] },
    'conference': { categories: ['tech accessories', 'office', 'pens', 'bags'] },
    'executive': { tags: ['executive', 'luxury'] },
    'luxury': { tags: ['luxury'] },
    'eco': { tags: ['eco-friendly'] },
    'sustainable': { tags: ['eco-friendly'] },
};


const createProductContext = (query: string, processedData: ProcessedData): { json: string; products: ProcessedProduct[]; shortCircuitResponse?: AiResponse } => {
    const lowerCaseQuery = query.toLowerCase();
    
    const alternativesRegexTest = /\b(alternatives?|similar to|instead of|out of stock|larger|smaller|different|than|bigger)\b/i;
    const alternativesRegexReplace = /\b(alternatives?|similar to|instead of|out of stock|larger|smaller|different|than|bigger|imprint|area|color)\b/gi;
    const refineNoiseWords = new RegExp(`\\b(alternative|alternatives|similar|instead|for|the|a|an|of|product|item|sku|in|with|and)\\b`, 'gi');

    if (alternativesRegexTest.test(lowerCaseQuery)) {
        const productIdentifierQuery = lowerCaseQuery
            .replace(alternativesRegexReplace, ' ')
            .replace(/\s+/g, ' ')
            .trim();

        if (!productIdentifierQuery) {
            return { json: '', products: [], shortCircuitResponse: { type: 'failure', meta: { message: "I understand you're looking for alternatives, but you need to specify which product you're comparing to." }}};
        }

        const productMatches = findProductMatches(productIdentifierQuery, processedData.products);

        if (productMatches.length > 0 && productMatches[0].score > 50) {
            const targetProduct = productMatches[0].product;
            
            let similarProducts = findSimilarProducts(targetProduct, processedData.products, 100, { deduplicate: false });
            let finalAlternatives: ProcessedProduct[] = [];

            const rawRefineQuery = lowerCaseQuery.replace(productIdentifierQuery, ' ');
            const sanitizedRefineQuery = rawRefineQuery.replace(refineNoiseWords, ' ').replace(/\s+/g, ' ').trim();
            
            if (sanitizedRefineQuery) {
                 const filters = parseRefineQuery(sanitizedRefineQuery);

                for (const filter of filters) {
                    if (filter.type === 'comparison') {
                        if (filter.attribute === 'imprint' && targetProduct.imprintAreaSqIn === undefined) {
                            return { json: '', products: [], shortCircuitResponse: { type: 'failure', meta: { message: `I can't compare by imprint area because the target product (${targetProduct.SKU}) doesn't have a parsable imprint dimension.` }}};
                        }
                    }
                }

                const targetImprintArea = targetProduct.imprintAreaSqIn;

                const filteredAlternatives = similarProducts.filter(product => {
                    return filters.every(filter => {
                        if (filter.type === 'keyword') {
                            return product.searchableText.toLowerCase().includes(filter.term);
                        }
                        if (filter.type === 'comparison') {
                            switch (filter.attribute) {
                                case 'imprint':
                                    const candImprint = product.imprintAreaSqIn;
                                    if (candImprint === undefined || targetImprintArea === undefined) return false;
                                    return filter.comparator === 'larger' ? candImprint > targetImprintArea : candImprint < targetImprintArea;
                            }
                        }
                        return true;
                    });
                });
                
                finalAlternatives = filteredAlternatives;

            } else {
                finalAlternatives = similarProducts;
            }

            const uniqueAlternatives = new Map<string, ProcessedProduct>();
            for (const product of finalAlternatives) {
                if (!uniqueAlternatives.has(product.baseSku)) {
                    uniqueAlternatives.set(product.baseSku, product);
                }
            }
            const deduplicatedAlternatives = Array.from(uniqueAlternatives.values());

            const comparisonFilter = parseRefineQuery(sanitizedRefineQuery).find(f => f.type === 'comparison') as ComparisonFilter | undefined;
            if (comparisonFilter) {
                const targetImprintArea = targetProduct.imprintAreaSqIn;
                deduplicatedAlternatives.sort((a, b) => {
                    if (comparisonFilter.attribute === 'imprint' && targetImprintArea) {
                        return (b.imprintAreaSqIn || 0) - (a.imprintAreaSqIn || 0);
                    }
                    return 0;
                });
            }

            const contextProducts = [targetProduct, ...deduplicatedAlternatives.slice(0, MAX_CANDIDATE_PRODUCTS - 1)];
            const leanJson = JSON.stringify(contextProducts.map((p, _index) => ({
                _index, SKU: p.SKU, Title: p.Title, ShortDescription: p.ShortDescription,
                categories: p.categories, materials: p.materials, colors: p.colors, tags: p.tags, imprintMethods: p.imprintMethods,
                imprintAreaSqIn: p.imprintAreaSqIn, ...p.product_details
            })));
            return { json: leanJson, products: contextProducts };
        }
        
        return { 
            json: '', products: [], shortCircuitResponse: { type: 'failure', meta: { message: `I understood you're looking for alternatives, but I couldn't confidently identify "${productIdentifierQuery}" in the catalog. Please try a more specific SKU or name.` }}};
    }
    
    const productMatches = findProductMatches(lowerCaseQuery, processedData.products);
    if (productMatches.length > 0) {
        const bestMatch = productMatches[0];
        const isScoreHighEnough = bestMatch.score >= 500;
        const isUnambiguous = productMatches.length === 1 || bestMatch.score > (productMatches[1].score * 2.5);
        if (isScoreHighEnough && isUnambiguous) {
            console.log(`Specific Intent: Detected for SKU: ${bestMatch.product.SKU}. Creating focused context.`);
            const contextProducts = [bestMatch.product];
            const leanJson = JSON.stringify(contextProducts.map((p, _index) => ({ _index, SKU: p.SKU, Title: p.Title, ShortDescription: p.ShortDescription, categories: p.categories, materials: p.materials, colors: p.colors, tags: p.tags, imprintMethods: p.imprintMethods, ...p.product_details })));
            return { json: leanJson, products: contextProducts };
        }
    }

    const collectionRegex = /\b(?:all|the|every)\s+([\w\s-]+?)\s*(?:in|from)\s+(?:the\s+)?([\w-]+)\s+(?:collection|family|line|series|group)\b|\b([\w-]+)\s+(?:collection|family|line|series|group)\b|\b(?:other|more|similar)\s+([\w-]+)s?\b/i;
    const collectionMatch = lowerCaseQuery.match(collectionRegex);
    const collectionName = collectionMatch ? (collectionMatch[2] || collectionMatch[3] || collectionMatch[4] || '').trim() : null;
    const itemType = collectionMatch ? (collectionMatch[1] || '').trim() : null;

    if (collectionName) {
        console.log(`Collection Intent: Detected for collection: '${collectionName}'. Item type: '${itemType || 'any'}'`);
        const singularCollectionName = singularize(collectionName);
        const collectionNameRegex = new RegExp(`\\b${escapeRegExp(singularCollectionName)}\\b`, 'i');
        let collectionProducts = processedData.products.filter(p => collectionNameRegex.test(p.Title));
        if (itemType) {
            const singularItemType = singularize(itemType);
            collectionProducts = collectionProducts.filter(p => p.categories.includes(singularItemType));
        }
        if (collectionProducts.length > 0) {
            console.log(`Found ${collectionProducts.length} products in the '${collectionName}' collection.`);
            const leanJson = JSON.stringify(collectionProducts.map((p, _index) => ({ _index, SKU: p.SKU, Title: p.Title, ShortDescription: p.ShortDescription, categories: p.categories, materials: p.materials, colors: p.colors, tags: p.tags, imprintMethods: p.imprintMethods, ...p.product_details })));
            return { json: leanJson, products: collectionProducts };
        }
    }

    console.log("Fallback to Optimized Thematic Intent engine.");
    const queryTerms = [...new Set(lowerCaseQuery.split(/[\s,.-]+/).filter(term => term.length > 2 && !STOP_WORDS.has(term)).map(term => singularize(term)))];
    
    const candidateIndices = new Set<number>();
    queryTerms.forEach(term => {
        if (processedData.productIndex.has(term)) {
            processedData.productIndex.get(term)!.forEach(index => candidateIndices.add(index));
        }
    });

    let candidateProducts = Array.from(candidateIndices).map(index => processedData.products[index]);
    
    if (candidateProducts.length === 0) {
        candidateProducts = processedData.products;
    }
    
    const keyAttributes: { type: 'tag' | 'category' | 'material' | 'color', value: string }[] = [];

    for (const theme in THEME_TO_ATTRIBUTE_MAP) {
        if (lowerCaseQuery.includes(theme)) {
            const attributes = THEME_TO_ATTRIBUTE_MAP[theme];
            attributes.tags?.forEach(t => keyAttributes.push({ type: 'tag', value: t }));
            attributes.colors?.forEach(c => keyAttributes.push({ type: 'color', value: c }));
            attributes.categories?.forEach(c => keyAttributes.push({ type: 'category', value: c }));
        }
    }

    queryTerms.forEach(term => {
        if (processedData.attributeKeywords.tag.has(term)) keyAttributes.push({ type: 'tag', value: term });
        if (processedData.attributeKeywords.category.has(term)) keyAttributes.push({ type: 'category', value: term });
        if (processedData.attributeKeywords.material.has(term)) keyAttributes.push({ type: 'material', value: term });
        if (processedData.attributeKeywords.color.has(term)) keyAttributes.push({ type: 'color', value: term });
    });

    const scoredProducts = candidateProducts.map(product => {
        let score = 0;
        queryTerms.forEach(term => {
            if (product.searchableText.includes(term)) score += 1;
            if (product.Title.toLowerCase().includes(term)) score += 10;
        });
        keyAttributes.forEach(filter => {
            if ( (filter.type === 'tag' && product.tags.includes(filter.value)) || (filter.type === 'category' && product.categories.includes(filter.value)) || (filter.type === 'material' && product.materials.includes(filter.value)) || (filter.type === 'color' && product.colors.includes(filter.value)) ) {
                 score += 100;
            }
        });
        return { product, score };
    }).filter(p => p.score > 0).sort((a, b) => b.score - a.score);

    const uniqueProducts = new Map<string, ProcessedProduct>();
    for (const { product } of scoredProducts) {
        if (!uniqueProducts.has(product.baseSku)) {
            uniqueProducts.set(product.baseSku, product);
        }
    }

    const finalProducts = Array.from(uniqueProducts.values()).slice(0, MAX_CANDIDATE_PRODUCTS);
    const richContext = finalProducts.map((p, _index) => ({ _index, SKU: p.SKU, Title: p.Title, ShortDescription: p.ShortDescription, categories: p.categories, materials: p.materials, colors: p.colors, tags: p.tags, imprintMethods: p.imprintMethods, ...p.product_details }));
    return { json: JSON.stringify(richContext), products: finalProducts };
};


const ChatView: React.FC<ChatViewProps> = ({ processedData, pricingMode, onAddToBoard, onAddVirtualBoard }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isResponding, setIsResponding] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatContainerRef.current?.scrollTo({
      top: chatContainerRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages]);


  const handleSendMessage = async (text: string, image?: { mimeType: string; data: string }) => {
    if (isResponding || (!text.trim() && !image)) return;
    
    const historyForAPI = messages.slice(-10);
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
    };
    setMessages((prev) => [...prev, userMessage]);
    setIsResponding(true);
    
    const modelMessageId = (Date.now() + 1).toString();
    setMessages((prev) => [
      ...prev,
      { id: modelMessageId, role: 'model', content: '' },
    ]);

    try {
      const productContext = createProductContext(text, processedData);

      if (productContext.shortCircuitResponse) {
          const finalMessage: ChatMessage = {
              id: modelMessageId, role: 'model', content: productContext.shortCircuitResponse
          };
          setMessages(prev => prev.map(msg => msg.id === modelMessageId ? finalMessage : msg));
          setIsResponding(false);
          return;
      }

      const validatedResponse = await generateValidatedResponse(historyForAPI, { text, image }, productContext, processedData.products);

      if (validatedResponse.type === 'command' && validatedResponse.command === '[COMMAND:LIST_ALL_SKUS]') {
          const allSkus = processedData.products.map(p => p.SKU).join(', ');
          const commandResponseMessage: ChatMessage = {
              id: modelMessageId,
              role: 'model',
              content: {
                type: 'failure',
                meta: { message: `As requested, here is the complete list of all product SKUs in the catalog:\n\n${allSkus}` }
              }
          };
          setMessages(prev => prev.map(msg => msg.id === modelMessageId ? commandResponseMessage : msg));
      } else {
        const finalMessage: ChatMessage = {
          id: modelMessageId,
          role: 'model',
          content: validatedResponse,
        };
        setMessages(prev => prev.map(msg => msg.id === modelMessageId ? finalMessage : msg));
      }

    } catch (err) {
      console.error(err);
      const errorMessage: AiResponse = {
        type: 'failure',
        meta: { message: 'Sorry, I encountered an error. Please try rephrasing your query or check the server connection.' }
      };
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === modelMessageId ? { ...msg, content: errorMessage } : msg
        )
      );
    } finally {
      setIsResponding(false);
    }
  };
  
  const handlePromptClick = (prompt: string) => {
    handleSendMessage(prompt);
  };

  return (
    <div className="flex flex-col h-full bg-surface-soft">
        <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-4 lg:p-6">
          <div className="max-w-4xl mx-auto space-y-6">
            {messages.length === 0 && !isResponding && (
            <div className="flex flex-col justify-center items-center h-full">
                    <div className="text-center max-w-2xl mx-auto">
                        <div className="mx-auto h-16 w-16 bg-primary/10 rounded-full flex items-center justify-center">
                            <svg className="h-10 w-10 text-primary-600" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                                <path d="M10 2a.75.75 0 01.75.75v.785c.943.14 1.84.448 2.673.913a.75.75 0 11-.71 1.295 5.496 5.496 0 00-4.826 0 .75.75 0 01-.71-1.295A6.995 6.995 0 019.25 3.535V2.75A.75.75 0 0110 2zM6.54 5.385a.75.75 0 10-.71 1.295A5.496 5.496 0 0110 8.5V11a.75.75 0 001.5 0V8.5a5.496 5.496 0 014.17-2.82.75.75 0 10-.71-1.295A6.995 6.995 0 0010 7V2.75a.75.75 0 00-1.5 0v4.25c-1.638 0-3.17.65-4.27 1.765a.75.75 0 101.06 1.06 4.01 4.01 0 013.21-1.235V11a.75.75 0 001.5 0V9.25a4.01 4.01 0 013.21 1.235.75.75 0 101.06-1.06A6.978 6.978 0 0011.5 7V3.535a6.995 6.995 0 00-4.96 1.85zM14 12a4 4 0 11-8 0 4 4 0 018 0z" />
                            </svg>
                        </div>
                        <h2 className="mt-4 text-3xl font-bold font-display text-text-heading">Intelligent Product Assistant</h2>
                        <p className="mt-2 text-text-muted">
                          {`Welcome! I have access to ${processedData.products.length} promotional products. How can I help you find the perfect one today?`}
                        </p>
                    </div>
            </div>
            )}
            {messages.map((msg) => (
            <ChatMessageComponent 
                key={msg.id} 
                message={msg} 
                isLoading={isResponding && msg.id === messages[messages.length - 1].id}
                productDB={processedData.products}
                pricingMode={pricingMode}
                onAddToBoard={onAddToBoard}
                onAddVirtualBoard={onAddVirtualBoard}
            />
            ))}
            </div>
        </div>
        <div className="p-4 bg-surface/80 backdrop-blur-sm border-t border-border-default">
            <div className="max-w-4xl mx-auto">
                {messages.length < 2 && <ExamplePrompts onPromptClick={handlePromptClick} />}
                <ChatInput onSendMessage={handleSendMessage} isLoading={isResponding} />
            </div>
        </div>
    </div>
  );
};

export default ChatView;