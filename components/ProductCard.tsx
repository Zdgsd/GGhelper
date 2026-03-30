import React, { useState, useMemo, useEffect } from 'react';
import { ProcessedProduct, PricingMode } from '../types.ts';
import { getProductPageUrl } from '../services/productImageService.ts';
import { mapColorNameToCss } from '../services/stringUtils.ts';

interface ProductCardProps {
  product: ProcessedProduct;
  pricingMode?: PricingMode;
  view?: 'default' | 'inline' | 'virtual-board';
  onOpen: (sku: string) => void;
  onAddToBoard: (product: ProcessedProduct) => void;
}

const ProductCard: React.FC<ProductCardProps> = React.memo(({ product, pricingMode = 'list', view = 'default', onOpen, onAddToBoard }) => {
    
    const placeholderUrl = `https://placehold.co/400x400/e2e8f0/475569/png?text=${encodeURIComponent(product.SKU)}`;
    
    const [activeColor, setActiveColor] = useState<string | null>(() => product.color_image_map ? Object.keys(product.color_image_map)[0] : null);
    
    const displayUrl = useMemo(() => {
        return (activeColor && product.color_image_map?.[activeColor]) || product.Image || placeholderUrl;
    }, [activeColor, product.Image, product.color_image_map, placeholderUrl]);
    
    const [currentImageUrl, setCurrentImageUrl] = useState(displayUrl);

    useEffect(() => {
        setCurrentImageUrl(displayUrl);
    }, [displayUrl]);

    const handleImageError = () => {
        if (currentImageUrl !== placeholderUrl) {
            setCurrentImageUrl(placeholderUrl);
        }
    };

    const handleAddToBoardClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        const productWithCurrentImage = { ...product, Image: displayUrl };
        onAddToBoard(productWithCurrentImage);
    };

    const calculatePrice = (price: number) => {
        if (pricingMode === 'net') return (price * 0.6).toFixed(2);
        return price.toFixed(2);
    };
    
    const PricingDisplay = () => {
        if (!product.pricing || product.pricing.length === 0) return null;
        return (
            <div className="mt-2 grid grid-cols-2 gap-1">
                {product.pricing.map((tier, idx) => (
                    <div key={idx} className="flex justify-between items-center bg-surface-soft px-1.5 py-0.5 rounded border border-border-default/30 text-[10px]">
                        <span className="text-text-muted font-bold">{tier.qty}</span>
                        <span className="text-primary-600 font-bold">${calculatePrice(tier.price)}</span>
                    </div>
                ))}
            </div>
        );
    };
    
    const ColorSwatches: React.FC<{onClick: (e: React.MouseEvent) => void}> = ({ onClick }) => {
        if (!product.color_image_map || Object.keys(product.color_image_map).length <= 1) return null;

        return (
            <div className="flex flex-wrap gap-1 mt-1.5" onClick={onClick}>
                {Object.keys(product.color_image_map).map(color => (
                    <button
                        key={color}
                        onClick={(e) => { e.stopPropagation(); setActiveColor(color); }}
                        className={`h-4 w-4 rounded-full border transition-all ${activeColor === color ? 'border-primary-500 ring-1 ring-primary-200' : 'border-slate-300 hover:border-slate-500'}`}
                        style={{ backgroundColor: mapColorNameToCss(color) }}
                        title={color}
                        aria-label={`Select color ${color}`}
                        aria-pressed={activeColor === color}
                    />
                ))}
            </div>
        );
    };
    
    if (view === 'inline') {
        return (
            <div className="flex items-start space-x-4 p-2 -ml-2 rounded-lg group">
                <div className="w-20 h-20 relative flex-shrink-0 bg-surface-muted rounded-md overflow-hidden">
                    <img 
                        src={currentImageUrl} 
                        onError={handleImageError}
                        alt={`Image of ${product.Title}`} 
                        className="w-full h-full object-cover bg-surface-muted"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                    />
                </div>
                <div className="flex-1 overflow-hidden pt-1">
                    <h4 className="font-semibold text-text-heading text-sm" title={product.Title}>{(product.Title) || 'Unknown Title'}</h4>
                    <p className="text-xs text-text-muted mt-0.5">SKU: {product.SKU}</p>
                    <PricingDisplay />
                    <ColorSwatches onClick={(e) => e.stopPropagation()} />
                </div>
                <button onClick={handleAddToBoardClick} className="px-3 py-1 bg-primary-500 text-white rounded-md text-xs font-semibold mt-1">
                    Add
                </button>
            </div>
        );
    }
    
    if (view === 'virtual-board') {
        return (
             <article data-testid={`product-card-${product.SKU}`} className="bg-surface rounded-xl p-2 shadow-sm flex flex-col group">
                <div className="aspect-square bg-surface-muted rounded-lg overflow-hidden relative">
                  <img src={currentImageUrl} onError={handleImageError} alt={product.Title} className="w-full h-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
                </div>
                <div className="px-1 py-2 flex-grow flex flex-col">
                    <h3 className="font-semibold text-xs leading-tight text-text-heading line-clamp-2 flex-grow">{product.Title}</h3>
                    <p className="text-xs text-text-muted mt-0.5">SKU: {product.SKU}</p>
                    <PricingDisplay />
                    <ColorSwatches onClick={(e) => e.stopPropagation()} />
                </div>
              <button onClick={handleAddToBoardClick} className="w-full mt-1 px-2 py-1.5 bg-primary-500 text-white rounded-md text-xs font-semibold hover:bg-primary-600 transition-colors">
                    Add to Board
              </button>
            </article>
        );
    }
    
    // Default View
    return (
        <article data-testid={`product-card-${product.SKU}`} className="bg-surface rounded-2xl p-3 shadow-sm hover:shadow-lg transition-all duration-200 ease-in-out flex flex-col hover:-translate-y-1 group">
          <button onClick={() => onOpen(product.SKU)} className="w-full text-left flex-grow flex flex-col">
            <div className="aspect-square bg-surface-muted rounded-xl overflow-hidden relative">
              <img src={currentImageUrl} onError={handleImageError} alt={product.Title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" referrerPolicy="no-referrer" />
            </div>
            <h3 className="mt-3 font-semibold text-sm leading-tight text-text-heading line-clamp-2 flex-grow">{product.Title}</h3>
            <PricingDisplay />
          </button>
          <div className="mt-3 flex items-center justify-between">
            <ColorSwatches onClick={(e) => e.stopPropagation()} />
            <button onClick={handleAddToBoardClick} className="px-4 py-1.5 bg-primary-500 text-white rounded-lg text-xs font-semibold hover:bg-primary-600 transition-colors">
                Add
            </button>
          </div>
        </article>
      );
});

export default ProductCard;