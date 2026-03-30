import React, { useState } from 'react';
import { ProcessedData, ProcessedProduct, RefineFilter, PricingMode } from '../types.ts';
import { findProductMatches } from '../services/productFinderService.ts';
import { findSimilarProducts } from '../services/productSimilarityService.ts';
import ProductCard from '../components/ProductCard.tsx';
import { parseRefineQuery } from '../services/stringUtils.ts';


interface AlternativesViewProps {
    processedData: ProcessedData;
    pricingMode: PricingMode;
    onAddToBoard: (product: ProcessedProduct) => void;
}

const AlternativesView: React.FC<AlternativesViewProps> = ({ processedData, pricingMode, onAddToBoard }) => {
    const [query, setQuery] = useState('');
    const [refineQuery, setRefineQuery] = useState('');
    const [targetProduct, setTargetProduct] = useState<ProcessedProduct | null>(null);
    const [alternatives, setAlternatives] = useState<ProcessedProduct[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [hasSearched, setHasSearched] = useState(false);

    const handleSearch = () => {
        if (!query.trim()) return;

        setIsLoading(true);
        setError(null);
        setHasSearched(true);
        setTargetProduct(null);
        setAlternatives([]);

        const matches = findProductMatches(query, processedData.products);
        const match = matches.length > 0 ? matches[0].product : null;

        if (match) {
            setTargetProduct(match);
            
            let similar = findSimilarProducts(match, processedData.products, 100);

            if (refineQuery.trim()) {
                const filters = parseRefineQuery(refineQuery);
                
                let canApplyAllFilters = true;
                let validationError: string | null = null;
                for (const filter of filters) {
                    if (filter.type === 'comparison') {
                        if (filter.attribute === 'imprint' && match.imprintAreaSqIn === undefined) {
                            canApplyAllFilters = false;
                            validationError = `Cannot compare by imprint area because the target product (${match.SKU}) does not have a parsable imprint dimension.`;
                            break;
                        }
                    }
                }

                if (!canApplyAllFilters) {
                    setError(validationError);
                    setAlternatives([]);
                } else if (filters.length > 0) {
                    const targetImprintArea = match.imprintAreaSqIn;
                    const targetColors = new Set(match.colors);

                    similar = similar.filter(product => {
                        return filters.every(filter => {
                            if (filter.type === 'keyword') {
                                return product.searchableText.toLowerCase().includes(filter.term);
                            }
                            
                            if (filter.type === 'comparison') {
                                switch (filter.attribute) {
                                    case 'imprint':
                                        const candImprint = product.imprintAreaSqIn;
                                        if (!candImprint || !targetImprintArea) return false;
                                        return filter.comparator === 'larger' 
                                            ? candImprint > targetImprintArea
                                            : candImprint < targetImprintArea;
                                    
                                    case 'color':
                                        if (filter.comparator === 'different') {
                                            return product.colors.some(c => !targetColors.has(c));
                                        }
                                        break;
                                }
                            }
                            return true;
                        });
                    });
                     setAlternatives(similar.slice(0, 12));
                } else {
                     setAlternatives(similar.slice(0, 12));
                }
            } else {
                setAlternatives(similar.slice(0, 12));
            }

        } else {
            setError(`Could not find a product matching "${query}". Please check the SKU or product name.`);
        }

        setIsLoading(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleSearch();
        }
    };

    return (
        <div className="flex flex-col h-full bg-slate-100">
            {/* Search Header */}
            <div className="p-4 bg-white border-b border-slate-200 shadow-sm sticky top-0 z-10">
                <div className="max-w-4xl mx-auto">
                    <h2 className="text-xl font-bold text-slate-800 font-display">Find Product Alternatives</h2>
                    <p className="text-sm text-slate-500 mt-1">Enter a product, then add required attributes to refine the alternatives.</p>
                    <div className="mt-4 space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 items-end">
                            <div className="md:col-span-1">
                                <label htmlFor="product-query" className="block text-xs font-medium text-slate-600 mb-1">SKU or Product Name</label>
                                <input
                                    id="product-query"
                                    type="text"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    placeholder="e.g., MTK or 'Ellipse Pen'"
                                    className="w-full p-2 bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:outline-none"
                                    disabled={isLoading}
                                    aria-label="SKU or Product Name"
                                />
                            </div>
                            <div className="md:col-span-1">
                                <label htmlFor="refine-query" className="block text-xs font-medium text-slate-600 mb-1">Required Attributes</label>
                                <input
                                    id="refine-query"
                                    type="text"
                                    value={refineQuery}
                                    onChange={(e) => setRefineQuery(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    placeholder="e.g., black ink, larger imprint"
                                    className="w-full p-2 bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:outline-none"
                                    disabled={isLoading}
                                    aria-label="Required Attributes"
                                />
                            </div>
                            <button
                                onClick={handleSearch}
                                disabled={isLoading || !query.trim()}
                                className="px-4 py-2 bg-primary-600 text-white font-semibold rounded-md hover:bg-primary-700 disabled:bg-slate-400 w-full md:w-auto"
                            >
                                {isLoading ? 'Searching...' : 'Find Alternatives'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                <div className="max-w-7xl mx-auto">
                    {!hasSearched && !isLoading && (
                        <div className="text-center py-16">
                             <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-16 w-16 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <h3 className="mt-4 text-xl font-semibold text-slate-700">Ready to Find Alternatives</h3>
                            <p className="mt-1 text-slate-500">Enter a product above to get started.</p>
                        </div>
                    )}

                    {isLoading && (
                         <div className="text-center py-16">
                            <svg className="mx-auto h-12 w-12 text-primary-500 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            <p className="mt-4 text-lg font-display font-semibold">Analyzing similarities...</p>
                        </div>
                    )}
                    
                    {error && !isLoading && (
                        <div className="text-center py-16 bg-red-50 border border-red-200 rounded-lg">
                             <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                            </svg>
                            <h3 className="mt-4 text-xl font-semibold text-red-700">Search Failed</h3>
                            <p className="mt-1 text-red-600 max-w-md mx-auto">{error}</p>
                        </div>
                    )}

                    {targetProduct && !error && !isLoading && (
                        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                            {/* Target Product Column */}
                            <div className="lg:col-span-1">
                                <h3 className="text-lg font-semibold font-display text-slate-700 mb-4 border-b-2 border-primary-500 pb-2">Target Product</h3>
                                <ProductCard product={targetProduct} view="default" pricingMode={pricingMode} onAddToBoard={onAddToBoard} onOpen={() => {}} />
                            </div>

                            {/* Alternatives Column */}
                            <div className="lg:col-span-3">
                                 <h3 className="text-lg font-semibold font-display text-slate-700 mb-4 border-b-2 border-slate-300 pb-2">Top Alternatives ({alternatives.length})</h3>
                                 {alternatives.length > 0 ? (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
                                        {alternatives.map(p => <ProductCard key={p.SKU} product={p} pricingMode={pricingMode} onAddToBoard={onAddToBoard} onOpen={() => {}} />)}
                                    </div>
                                 ) : (
                                    <div className="text-center py-12 border border-dashed border-slate-300 rounded-lg">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                        </svg>
                                        <h3 className="mt-4 text-lg font-semibold text-slate-600">No Alternatives Match Your Criteria</h3>
                                        <p className="mt-1 text-slate-500">Try removing some of the required attributes to see more results.</p>
                                    </div>
                                 )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AlternativesView;