import React from 'react';
import { ChatMessage, AiResponse, ProcessedProduct, AiResponseItem, AiVirtualBoard, PricingMode } from '../types';
import ProductCard from './ProductCard';
// FIX: Switched to centralized PriceType from types.ts
// import { PriceType } from '../types.ts';

interface ChatMessageProps {
    message: ChatMessage;
    isLoading: boolean;
    productDB: ProcessedProduct[];
    pricingMode: PricingMode;
    onAddToBoard: (product: ProcessedProduct) => void;
    onAddVirtualBoard: (board: AiVirtualBoard, products: ProcessedProduct[]) => void;
}

const productMap = new Map<string, ProcessedProduct>();

const LoadingIndicator: React.FC = () => (
    <div className="thinking-dots text-text-muted">
        <span />
        <span />
        <span />
    </div>
);

const AiFailureMessage: React.FC<{ meta: { message: string } }> = ({ meta }) => (
    <div className="bg-destructive/10 text-destructive p-3 rounded-lg border border-destructive/20">
        <p className="text-sm whitespace-pre-wrap">{meta.message}</p>
    </div>
);

const AiListItem: React.FC<{ item: AiResponseItem, product?: ProcessedProduct, pricingMode: PricingMode, onAddToBoard: (product: ProcessedProduct) => void; }> = ({ item, product, pricingMode, onAddToBoard }) => {
    if (!product) {
        return <div className="text-sm text-destructive p-2">Error: Could not find product with SKU: {item.sku}</div>;
    }
    return (
        <div className="border-b border-border-default last:border-b-0">
            <ProductCard product={product} view="inline" pricingMode={pricingMode} onAddToBoard={onAddToBoard} onOpen={() => {}} />
            <div className="mt-2 ml-4 pl-2 border-l-2 border-border-default mb-4">
                <p className="text-sm text-text-body px-3">{item.summary}</p>
                {item.keySpecifications && item.keySpecifications.length > 0 && (
                     <div className="mt-2 px-3">
                        <ul className="text-xs text-text-muted space-y-1 list-disc list-inside">
                            {item.keySpecifications.map(spec => (
                                <li key={spec.name}><span className="font-semibold">{spec.name}:</span> {String(spec.value)}</li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </div>
    );
};

const AiVirtualBoardComponent: React.FC<{ board: AiVirtualBoard, productMap: Map<string, ProcessedProduct>, pricingMode: PricingMode, onAddToBoard: (product: ProcessedProduct) => void; }> = ({ board, productMap, pricingMode, onAddToBoard }) => (
    <div className="space-y-4">
        <div className="p-1">
            <h2 className="text-xl font-bold font-display text-text-heading">{board.title}</h2>
            <p className="mt-1 text-sm text-text-body">{board.creativeRationale}</p>
        </div>
        <div className="space-y-6">
            {board.sections.map((section, index) => (
                <div key={index} className="bg-surface-soft p-3 rounded-lg border border-border-default">
                    <h3 className="text-lg font-semibold font-display text-text-heading">{section.title}</h3>
                    <p className="text-sm text-text-muted italic mb-3">"{section.mapping}"</p>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                         {section.skus.map(sku => {
                            const product = productMap.get(sku);
                            return product ? <ProductCard key={sku} product={product} view="virtual-board" pricingMode={pricingMode} onAddToBoard={onAddToBoard} onOpen={() => {}}/> : null;
                        })}
                    </div>
                </div>
            ))}
        </div>
    </div>
);

const ModelMessageContent: React.FC<Omit<ChatMessageProps, 'message' | 'isLoading'> & { content: AiResponse }> = ({ content, productDB, pricingMode, onAddToBoard, onAddVirtualBoard }) => {
    if (productMap.size !== productDB.length) {
        productMap.clear();
        productDB.forEach(p => productMap.set(p.SKU, p));
    }
    
    const QuickActions: React.FC = () => {
        if (content.type !== 'virtualBoard' || !content.virtualBoard) return null;
        
        const board = content.virtualBoard;
        const skus = board.sections.flatMap(s => s.skus) || [];

        if (skus.length === 0) return null;

        const handleAddBoard = () => {
            const products = skus.map(sku => productMap.get(sku)).filter((p): p is ProcessedProduct => p !== undefined);
            onAddVirtualBoard(board, products);
        };
        
        return (
            <div className="mt-3 pt-3 border-t border-border-default">
                <button onClick={handleAddBoard} className="w-full text-center px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold rounded-md transition-colors">
                    Add this Virtual Board to My Board ({skus.length} items)
                </button>
            </div>
        );
    };

    const renderMainContent = () => {
        switch (content.type) {
            case 'list':
            case 'single':
                return <div className="space-y-4">{content.items?.map(item => <AiListItem key={item.sku} item={item} product={productMap.get(item.sku)} pricingMode={pricingMode} onAddToBoard={onAddToBoard}/>)}</div>;
            case 'virtualBoard':
                return content.virtualBoard ? <AiVirtualBoardComponent board={content.virtualBoard} productMap={productMap} pricingMode={pricingMode} onAddToBoard={onAddToBoard}/> : null;
            case 'failure':
            case 'command':
                return content.meta ? <AiFailureMessage meta={content.meta} /> : null;
            default:
                return <AiFailureMessage meta={{ message: "Received an unknown response type from the assistant." }} />;
        }
    };
    
    return (
        <div>
            {renderMainContent()}
            {content.type === 'virtualBoard' && <QuickActions />}
        </div>
    )
};

const ChatMessageComponent: React.FC<ChatMessageProps> = (props) => {
    const { message, isLoading } = props;
    const isModel = message.role === 'model';
    
    const renderContent = () => {
        if (isLoading) return <LoadingIndicator />;
        if (isModel) {
            if (!message.content) return <LoadingIndicator />;
            if (typeof message.content === 'object') {
                return <ModelMessageContent {...props} content={message.content} />;
            }
        }
        if (typeof message.content === 'string') {
            return <p className="whitespace-pre-wrap">{message.content}</p>;
        }
        return null;
    };

    return (
        <div className={`flex items-start space-x-3 max-w-full ${!isModel && 'flex-row-reverse space-x-reverse'}`}>
            {isModel && (
                 <div className="flex-shrink-0 w-8 h-8 rounded-full bg-surface-muted flex items-center justify-center shadow-sm border border-border-default">
                    <svg className="h-5 w-5 text-text-muted" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M10 2a.75.75 0 01.75.75v.785c.943.14 1.84.448 2.673.913a.75.75 0 11-.71 1.295 5.496 5.496 0 00-4.826 0 .75.75 0 01-.71-1.295A6.995 6.995 0 019.25 3.535V2.75A.75.75 0 0110 2zM6.54 5.385a.75.75 0 10-.71 1.295A5.496 5.496 0 0110 8.5V11a.75.75 0 001.5 0V8.5a5.496 5.496 0 014.17-2.82.75.75 0 10-.71-1.295A6.995 6.995 0 0010 7V2.75a.75.75 0 00-1.5 0v4.25c-1.638 0-3.17.65-4.27 1.765a.75.75 0 101.06 1.06 4.01 4.01 0 013.21-1.235V11a.75.75 0 001.5 0V9.25a4.01 4.01 0 013.21 1.235.75.75 0 101.06-1.06A6.978 6.978 0 0011.5 7V3.535a6.995 6.995 0 00-4.96 1.85zM14 12a4 4 0 11-8 0 4 4 0 018 0z" />
                    </svg>
                </div>
            )}
            <div className={`p-3 rounded-xl max-w-2xl shadow-sm ${isModel ? 'bg-surface rounded-tl-lg border border-border-default' : 'bg-primary-600 text-white rounded-br-lg'}`}>
                {renderContent()}
            </div>
        </div>
    );
};

export default ChatMessageComponent;