import React from 'react';
import { useState, useMemo, useEffect, useRef } from 'react';
import { ProcessedData, ActiveTreeFilters, ProcessedProduct, FilterTreeNode, PricingMode } from '../types.ts';
import FilterTreeSidebar from '../components/FilterTreeSidebar.tsx';
import ProductGrid from '../components/ProductGrid';
import { mapColorNameToCss, singularize, colorFamilyOf } from '../services/stringUtils.ts';

interface ExplorerViewProps {
    processedData: ProcessedData;
    pricingMode: PricingMode;
    onPricingModeChange: (mode: PricingMode) => void;
    onAddToBoard: (product: ProcessedProduct) => void;
}

const ProductDetailModal: React.FC<{
    product: ProcessedProduct;
    pricingMode: PricingMode;
    onClose: () => void;
    onAddToBoard: (product: ProcessedProduct) => void;
}> = ({ product, pricingMode, onClose, onAddToBoard }) => {
    const placeholderUrl = `https://placehold.co/600x600/e2e8f0/475569/png?text=${encodeURIComponent(product.SKU)}`;
    const [currentImageUrl, setCurrentImageUrl] = useState(product.Image || placeholderUrl);

    useEffect(() => {
        setCurrentImageUrl(product.Image || placeholderUrl);
    }, [product.Image, placeholderUrl]);

    const handleImageError = () => {
        if (currentImageUrl !== placeholderUrl) {
            setCurrentImageUrl(placeholderUrl);
        }
    };
     
    const calculatePrice = (price: number) => {
        if (pricingMode === 'net') return (price * 0.6).toFixed(2);
        return price.toFixed(2);
    };

    return (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-surface rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl" onClick={e => e.stopPropagation()}>
                <div className="p-4 border-b border-border-default flex items-center justify-between">
                    <h2 className="text-lg font-bold font-display text-text-heading truncate pr-4">{product.Title}</h2>
                    <button onClick={onClose} className="p-1 text-text-muted hover:text-text-heading rounded-full hover:bg-surface-muted">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Left Pane */}
                    <div>
                        <div className="aspect-square bg-surface-muted rounded-xl overflow-hidden">
                           <img 
                                src={currentImageUrl} 
                                onError={handleImageError}
                                alt={product.Title} 
                                className="w-full h-full object-cover" 
                                referrerPolicy="no-referrer"
                            />
                        </div>
                        {product.color_image_map && (
                            <div className="mt-4">
                                <h4 className="text-sm font-semibold text-text-heading mb-2">Colors</h4>
                                <div className="flex flex-wrap gap-2">
                                    {Object.keys(product.color_image_map).map(color => (
                                        <div key={color} className="flex items-center space-x-2 text-sm text-text-muted">
                                            <span className="h-5 w-5 rounded-full border border-border-default" style={{ backgroundColor: mapColorNameToCss(color) }} title={color}/>
                                            <span>{color}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                    {/* Right Pane */}
                    <div>
                        <p className="text-sm text-text-muted">{product.ShortDescription}</p>
                        
                        <div className="mt-4 grid grid-cols-1 gap-4 text-sm">
                            <div className="bg-surface-soft p-3 rounded-lg">
                                <p className="text-xs text-text-muted">SKU</p>
                                <p className="font-semibold text-text-heading">{product.SKU}</p>
                            </div>
                        </div>

                        {product.pricing && product.pricing.length > 0 && (
                            <div className="mt-4">
                                <h4 className="text-sm font-semibold text-text-heading border-b border-border-default pb-2 flex justify-between items-center">
                                    <span>Pricing ({pricingMode === 'net' ? 'Net' : 'List'})</span>
                                    <span className="text-[10px] font-normal text-text-muted uppercase tracking-wider">USD</span>
                                </h4>
                                <div className="grid grid-cols-4 gap-2 mt-2">
                                    {product.pricing.map((tier, idx) => (
                                        <div key={idx} className="bg-surface-soft p-2 rounded-lg text-center border border-border-default/50">
                                            <p className="text-[10px] text-text-muted font-bold uppercase">{tier.qty}+</p>
                                            <p className="text-sm font-bold text-primary-600">${calculatePrice(tier.price)}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="mt-4 space-y-3">
                            <h4 className="text-sm font-semibold text-text-heading border-b border-border-default pb-2">Specifications</h4>
                             {Object.entries(product.product_details).slice(0, 6).map(([key, value]) => (
                                <div key={key} className="flex justify-between text-sm">
                                    <span className="text-text-muted">{key}</span>
                                    <span className="font-medium text-text-heading text-right">{value}</span>
                                </div>
                             ))}
                        </div>
                    </div>
                </div>
                <div className="p-4 border-t border-border-default flex justify-end">
                    <button onClick={() => { onAddToBoard(product); onClose(); }} className="px-5 py-2 bg-primary-600 text-white font-semibold rounded-lg hover:bg-primary-700 transition-colors">
                        Add to Board
                    </button>
                </div>
            </div>
        </div>
    )
}

const PreviewPopover: React.FC<{
    previewNode: { node: FilterTreeNode; target: HTMLElement } | null;
    products: ProcessedProduct[];
    onClose: () => void;
}> = ({ previewNode, products, onClose }) => {
    const popoverRef = useRef<HTMLDivElement>(null);
    const productMap = useMemo(() => new Map(products.map(p => [p.SKU, p])), [products]);

    useEffect(() => {
        if (!previewNode || !popoverRef.current) return;
        
        const targetRect = previewNode.target.getBoundingClientRect();
        const popoverRect = popoverRef.current.getBoundingClientRect();
        
        popoverRef.current.style.top = `${targetRect.top}px`;
        popoverRef.current.style.left = `${targetRect.right + 8}px`;

        if (window.innerHeight - targetRect.top < popoverRect.height) {
            popoverRef.current.style.top = `${targetRect.bottom - popoverRect.height}px`;
        }

    }, [previewNode]);

    if (!previewNode) return null;

    const exampleProducts = previewNode.node.exampleSkus
        .map(sku => productMap.get(sku))
        .filter((p): p is ProcessedProduct => !!p);

    return (
        <div ref={popoverRef} className="fixed bg-surface p-3 rounded-xl shadow-2xl z-30 w-80 border border-border-default animate-fade-in" onMouseLeave={onClose}>
            <h4 className="text-sm font-semibold text-text-heading mb-2 px-1">Preview: {previewNode.node.label}</h4>
            {exampleProducts.length > 0 ? (
                <div className="grid grid-cols-3 gap-2">
                    {exampleProducts.map(product => (
                        <div key={product.SKU} className="aspect-square bg-surface-muted rounded-md overflow-hidden">
                            <img 
                                src={product.Image || `https://placehold.co/100x100/e2e8f0/475569/png?text=${encodeURIComponent(product.SKU)}`} 
                                alt={product.Title} 
                                className="w-full h-full object-cover"
                                title={`${product.Title} (${product.SKU})`}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                            />
                        </div>
                    ))}
                </div>
            ) : (
                <p className="text-xs text-text-muted p-2">No product examples for this filter.</p>
            )}
            <style>{`
                @keyframes fade-in {
                    from { opacity: 0; transform: scale(0.95); }
                    to { opacity: 1; transform: scale(1); }
                }
                .animate-fade-in { animation: fade-in 0.15s ease-out; }
            `}</style>
        </div>
    );
};


const imprintBucketOf = (sqIn: number | undefined | null) => {
    if (sqIn === undefined || sqIn === null) return 'Unknown';
    if (sqIn < 6) return 'Small';
    if (sqIn < 15) return 'Medium';
    return 'Large';
}

const applyFiltersV2 = (products: ProcessedProduct[], filters: ActiveTreeFilters): ProcessedProduct[] => {
  if (Object.keys(filters).length === 0) return products;

  const activeFilterKeys = Object.keys(filters).filter(key => {
    const value = filters[key as keyof ActiveTreeFilters];
    if (typeof value === 'string') return value.trim() !== '';
    if (Array.isArray(value)) return value.length > 0;
    return false;
  });

  if (activeFilterKeys.length === 0) return products;

  return products.filter(product => {
    const { search, materials, categoryPaths, imprintSizeBuckets, tags, colorFamilies } = filters;

    if (search && !product.searchableText.includes(search.toLowerCase())) return false;
    
    if (categoryPaths?.length) {
      const productPaths = (product.categoryPath || '').split(';').filter(Boolean);
      if (productPaths.length === 0) return false;

      const match = categoryPaths.some(selectedPath => {
         const pathWithoutRoot = selectedPath.substring(selectedPath.indexOf('>') + 1);
         return productPaths.some(pPath => pPath.startsWith(pathWithoutRoot));
      });
      if (!match) return false;
    }

    if (materials?.length) {
        const productMaterials = new Set(product.materials);
        const match = materials.some(path => {
            const materialName = path.substring(path.lastIndexOf('>') + 1).toLowerCase();
            return productMaterials.has(singularize(materialName));
        });
        if (!match) return false;
    }

     if (imprintSizeBuckets?.length) {
        const bucket = imprintBucketOf(product.imprintAreaSqIn);
        const match = imprintSizeBuckets.some(path => path.endsWith(bucket));
        if(!match) return false;
    }

    if (tags?.length) {
        const productTags = new Set(product.tags);
        const match = tags.some(path => {
            const tagName = path.substring(path.lastIndexOf('>') + 1).toLowerCase();
            return productTags.has(singularize(tagName));
        });
        if (!match) return false;
    }
    
    if (colorFamilies?.length) {
        const selectedFamilyNames = new Set(colorFamilies.filter(p => p.split('>').length === 2).map(p => p.split('>')[1]));
        const selectedExactColors = new Set(colorFamilies.filter(p => p.split('>').length === 3).map(p => p.split('>')[2].toLowerCase()));

        if (selectedFamilyNames.size > 0 || selectedExactColors.size > 0) {
            const match = product.colors.some(pColor => {
                const lowerColor = pColor.toLowerCase();
                if (selectedExactColors.has(lowerColor)) {
                    return true;
                }
                const family = colorFamilyOf(pColor);
                if (selectedFamilyNames.has(family)) {
                    return true;
                }
                return false;
            });
            if (!match) return false;
        }
    }

    return true;
  });
};


const ExplorerView: React.FC<ExplorerViewProps> = ({ processedData, pricingMode, onPricingModeChange, onAddToBoard }) => {
    const [activeFilters, setActiveFilters] = useState<ActiveTreeFilters>({});
    const [modalSku, setModalSku] = useState<string | null>(null);
    const [previewNode, setPreviewNode] = useState<{ node: FilterTreeNode; target: HTMLElement } | null>(null);
    const previewTimeoutRef = useRef<number | null>(null);


    const filteredProducts = useMemo(() => applyFiltersV2(processedData.products, activeFilters), [processedData.products, activeFilters]);
    const modalProduct = useMemo(() => processedData.products.find(p => p.SKU === modalSku), [modalSku, processedData.products]);
    
    const handleRemoveFilter = (filterType: keyof ActiveTreeFilters, value: string) => {
        setActiveFilters(prev => {
            const newFilters = {...prev};
            const current = newFilters[filterType];
            if (Array.isArray(current)) {
                // @ts-ignore
                newFilters[filterType] = current.filter(v => v !== value);
                // @ts-ignore
                if (newFilters[filterType].length === 0) {
                    delete newFilters[filterType];
                }
            }
            return newFilters;
        });
    };
    
    const handlePreviewEnter = (node: FilterTreeNode, target: HTMLElement) => {
        if (previewTimeoutRef.current) clearTimeout(previewTimeoutRef.current);
        previewTimeoutRef.current = window.setTimeout(() => {
             setPreviewNode({ node, target });
        }, 150);
    };

    const handlePreviewLeave = () => {
        if (previewTimeoutRef.current) clearTimeout(previewTimeoutRef.current);
        previewTimeoutRef.current = window.setTimeout(() => {
            setPreviewNode(null);
        }, 200); 
    };

    const ActiveFilterChips: React.FC = () => {
        const chips = Object.entries(activeFilters).flatMap(([type, values]) => 
            (Array.isArray(values) ? values : []).map(value => ({type: type as keyof ActiveTreeFilters, value}))
        );

        if (chips.length === 0) return null;

        return (
            <div className="p-4 border-b border-border-default">
                <div className="flex flex-wrap gap-2 items-center">
                    <span className="text-sm font-semibold text-text-muted">Active:</span>
                    {chips.map(({type, value}) => (
                        <div key={`${type}-${value}`} className="flex items-center bg-primary-100 text-primary-800 text-xs font-semibold px-2 py-1 rounded-full">
                            <span className="font-normal">{value.split('>').slice(1).join(' › ')}</span>
                            <button onClick={() => handleRemoveFilter(type, value)} className="ml-1.5 p-0.5 rounded-full hover:bg-primary-200">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    return (
        <div className="flex h-full bg-surface-soft">
            <FilterTreeSidebar 
                filterTree={processedData.filterTree}
                activeFilters={activeFilters}
                onFilterChange={setActiveFilters}
                onPreviewEnter={handlePreviewEnter}
                onPreviewLeave={handlePreviewLeave}
            />
            <main className="flex-1 overflow-y-auto flex flex-col">
                <div className="p-4 border-b border-border-default flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-bold font-display text-text-heading">Product Explorer</h2>
                        <p className="text-sm text-text-muted mt-1">{filteredProducts.length} products found</p>
                    </div>
                    <div className="flex items-center bg-surface-muted p-1 rounded-lg border border-border-default">
                        <button 
                            onClick={() => onPricingModeChange('list')}
                            className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${pricingMode === 'list' ? 'bg-white text-primary-600 shadow-sm' : 'text-text-muted hover:text-text-heading'}`}
                        >
                            LIST
                        </button>
                        <button 
                            onClick={() => onPricingModeChange('net')}
                            className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${pricingMode === 'net' ? 'bg-white text-primary-600 shadow-sm' : 'text-text-muted hover:text-text-heading'}`}
                        >
                            NET
                        </button>
                    </div>
                </div>
                <ActiveFilterChips />
                <div className="flex-1">
                    <ProductGrid 
                        products={filteredProducts} 
                        pricingMode={pricingMode}
                        onOpenModal={setModalSku}
                        onAddToBoard={onAddToBoard}
                    />
                </div>
            </main>
            {modalProduct && (
                <ProductDetailModal 
                    product={modalProduct}
                    pricingMode={pricingMode}
                    onClose={() => setModalSku(null)}
                    onAddToBoard={onAddToBoard}
                />
            )}
            <div onMouseEnter={() => { if (previewTimeoutRef.current) clearTimeout(previewTimeoutRef.current) }} onMouseLeave={handlePreviewLeave}>
                <PreviewPopover previewNode={previewNode} products={processedData.products} onClose={handlePreviewLeave} />
            </div>
        </div>
    );
};

export default ExplorerView;