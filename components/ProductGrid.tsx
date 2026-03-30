import React from 'react';
// FIX: Removed non-existent 'BoardItem' type. 'onAddToBoard' now uses 'ProcessedProduct'.
import { ProcessedProduct, PricingMode } from '../types';
import ProductCard from './ProductCard';

interface ProductGridProps {
  products: ProcessedProduct[];
  pricingMode: PricingMode;
  onOpenModal: (sku: string) => void;
  onAddToBoard: (product: ProcessedProduct) => void;
}

const ProductGrid: React.FC<ProductGridProps> = ({ products, pricingMode, onOpenModal, onAddToBoard }) => {
  if (products.length === 0) {
    return (
        <div className="flex flex-col justify-center items-center h-full text-center p-4">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <h3 className="mt-4 text-xl font-semibold text-text-heading">No Products Found</h3>
            <p className="mt-1 text-text-muted">Try adjusting your search or filter criteria, or ask our AI Assistant!</p>
        </div>
    );
  }
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4 p-4">
      {products.map(product => (
        <ProductCard 
            key={product.SKU} 
            product={product} 
            pricingMode={pricingMode}
            onOpen={onOpenModal}
            onAddToBoard={onAddToBoard}
        />
      ))}
    </div>
  );
};

export default ProductGrid;