import React from 'react';
import { useState, useEffect } from 'react';
import { ProcessedData, ProcessedProduct, AiVirtualBoard, PricingMode } from './types.ts';
import { fetchProducts } from './services/productService.ts';
import ChatView from './views/ChatView.tsx';
import ExplorerView from './views/ExplorerView.tsx';
import AlternativesView from './views/AlternativesView.tsx';
import IdeaGeneratorView from './views/IdeaGeneratorView.tsx';
import Header from './components/Header.tsx';
import Login from './components/Login.tsx';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { mapColorNameToCss } from './services/stringUtils.ts';

type View = 'assistant' | 'explorer' | 'alternatives' | 'idea-generator';

interface BoardState {
    items: ProcessedProduct[];
    virtualBoard?: AiVirtualBoard;
}

const BoardsPanel: React.FC<{
    isOpen: boolean;
    board: BoardState;
    onClose: () => void;
    onRemove: (sku: string) => void;
    onDownloadPdf: () => void;
    isPdfExporting: boolean;
    pdfProgress: number;
}> = ({ isOpen, board, onClose, onRemove, onDownloadPdf, isPdfExporting, pdfProgress }) => {
    
    return (
        <div className={`fixed top-0 right-0 h-full bg-surface shadow-2xl z-40 transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : 'translate-x-full'} w-full max-w-sm border-l border-border-default flex flex-col`}>
            <div className="p-4 border-b border-border-default flex items-center justify-between">
                <h2 className="text-xl font-bold font-display text-text-heading">My Board ({board.items.length})</h2>
                <button onClick={onClose} className="p-1 text-text-muted hover:text-text-heading rounded-full hover:bg-surface-muted">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
            </div>
            {board.items.length > 0 ? (
                <>
                    <div className="flex-1 overflow-y-auto p-3 space-y-2">
                        {board.items.map(item => (
                            <div key={item.SKU} className="flex items-center justify-between p-2 bg-surface-soft rounded-lg group/item">
                                <div className="flex items-center space-x-3 overflow-hidden">
                                    <img src={item.Image || `https://placehold.co/100x100/e2e8f0/475569/png?text=${encodeURIComponent(item.SKU)}`} alt={item.Title} className="w-12 h-12 object-cover rounded-md flex-shrink-0" referrerPolicy="no-referrer" />
                                    <div className="overflow-hidden">
                                        <p className="text-sm font-semibold text-text-heading truncate">{item.Title}</p>
                                        <p className="text-xs text-text-muted">{item.SKU}</p>
                                    </div>
                                </div>
                                <button onClick={() => onRemove(item.SKU)} className="p-1.5 text-text-muted hover:text-red-500 rounded-full hover:bg-red-50 transition-colors">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                </button>
                            </div>
                        ))}
                    </div>
                    <div className="p-4 border-t border-border-default space-y-2">
                        <button 
                            onClick={onDownloadPdf} 
                            disabled={isPdfExporting} 
                            className="w-full py-2 px-4 bg-primary-600 text-white font-semibold rounded-lg hover:bg-primary-700 transition-colors disabled:bg-slate-400 disabled:cursor-wait relative overflow-hidden flex items-center justify-center"
                        >
                            {isPdfExporting ? (
                                <>
                                    <div className="absolute top-0 left-0 h-full bg-primary-700/50 transition-all duration-200 ease-linear" style={{ width: `${pdfProgress}%` }}></div>
                                    <span className="relative">Generating PDF... ({Math.round(pdfProgress)}%)</span>
                                </>
                            ) : (
                                'Download as PDF'
                            )}
                        </button>
                    </div>
                </>
            ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-slate-300" fill="none" viewBox="0 0 24 24" strokeWidth="1"><path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                    <p className="mt-4 font-semibold text-text-heading">Your board is empty</p>
                    <p className="text-sm text-text-muted">Add products from the Explorer or AI Assistant.</p>
                </div>
            )}
        </div>
    );
}


const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [processedData, setProcessedData] = useState<ProcessedData | null>(null);
  const [dataStatus, setDataStatus] = useState<'loading' | 'local'>('loading');
  const [loadingMessage, setLoadingMessage] = useState('Loading Product Intelligence...');
  const [activeView, setActiveView] = useState<View>('assistant');
  const [pricingMode, setPricingMode] = useState<PricingMode>('list');
  const [board, setBoard] = useState<BoardState>({ items: [], virtualBoard: undefined });
  const [isBoardOpen, setIsBoardOpen] = useState(false);
  const [isPdfExporting, setIsPdfExporting] = useState(false);
  const [pdfProgress, setPdfProgress] = useState(0);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('darkMode');
      if (saved !== null) return saved === 'true';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('darkMode', isDarkMode.toString());
  }, [isDarkMode]);

  const toggleDarkMode = () => setIsDarkMode(prev => !prev);

  const handleAddToBoard = (productToAdd: ProcessedProduct) => {
    setBoard(prev => {
        if (prev.items.find(item => item.SKU === productToAdd.SKU)) return prev;
        return { items: [...prev.items, productToAdd], virtualBoard: undefined };
    });
    setIsBoardOpen(true);
  };

  const handleAddVirtualBoard = (boardData: AiVirtualBoard, products: ProcessedProduct[]) => {
      setBoard({ items: products, virtualBoard: boardData });
      setIsBoardOpen(true);
  }

  const handleRemoveFromBoard = (skuToRemove: string) => {
    setBoard(prev => ({
        items: prev.items.filter(item => item.SKU !== skuToRemove),
        virtualBoard: undefined
    }));
  };

    const generateProductCardHtml = (item: ProcessedProduct, imageUrl: string): string => {
        let colorSwatchesHtml = '';
        if (item.color_image_map && Object.keys(item.color_image_map).length > 0) {
            colorSwatchesHtml += '<div style="display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px; height: 16px; align-items: center;">';
            Object.keys(item.color_image_map).slice(0, 8).forEach(color => { // Limit swatches for cleanliness
                colorSwatchesHtml += `<div title="${color}" style="height: 12px; width: 12px; border-radius: 9999px; border: 1px solid #CBD5E1; background-color: ${mapColorNameToCss(color)};"></div>`;
            });
            colorSwatchesHtml += '</div>';
        }

        return `
            <div style="font-family: Inter, sans-serif; width: 320px; border: 1px solid #E2E8F0; border-radius: 12px; padding: 12px; background-color: white; display: flex; flex-direction: column; height: 100%;">
                <div style="aspect-ratio: 1/1; background-color: #F1F5F9; border-radius: 8px; overflow: hidden; margin-bottom: 8px;">
                    <img src="${imageUrl}" style="width: 100%; height: 100%; object-fit: cover;" referrerPolicy="no-referrer" />
                </div>
                <div style="flex-grow: 1; display: flex; flex-direction: column;">
                    <h3 style="font-weight: 600; font-size: 14px; color: #1E293B; line-height: 1.4; word-break: break-word; flex-grow: 1;">${item.Title}</h3>
                    <p style="font-size: 11px; color: #64748B; margin-top: 4px;">SKU: ${item.SKU}</p>
                </div>
                ${colorSwatchesHtml}
            </div>`;
    };

    const handleDownloadPdf = async () => {
        if (!board.virtualBoard || board.items.length === 0) return;
        setIsPdfExporting(true);
        setPdfProgress(0);

        const pdf = new jsPDF('p', 'mm', 'a4');
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const margin = 15;
        const usableWidth = pageWidth - (margin * 2);

        const renderContainer = document.createElement('div');
        renderContainer.style.position = 'absolute';
        renderContainer.style.left = '-9999px';
        renderContainer.style.top = '0';
        document.body.appendChild(renderContainer);

        const renderCardToJpeg = (product: ProcessedProduct): Promise<string | null> => {
            return new Promise((resolve) => {
                const placeholder = `https://placehold.co/320x320/e2e8f0/475569/png?text=${encodeURIComponent(product.SKU)}`;
                const imageUrl = product.Image || placeholder;

                const image = new Image();
                image.crossOrigin = "Anonymous";
                image.onload = () => {
                    renderContainer.innerHTML = generateProductCardHtml(product, image.src);
                    const cardElement = renderContainer.firstElementChild as HTMLElement;
                    if (!cardElement) return resolve(null);
                    html2canvas(cardElement, { scale: 2, useCORS: true, logging: false })
                        .then(canvas => resolve(canvas.toDataURL('image/jpeg', 0.85)))
                        .catch(err => {
                             console.error(`html2canvas failed for SKU: ${product.SKU}. Error:`, err);
                             resolve(null);
                        });
                };
                image.onerror = () => {
                     // Fallback to placeholder if original fails
                    renderContainer.innerHTML = generateProductCardHtml(product, placeholder);
                    const cardElement = renderContainer.firstElementChild as HTMLElement;
                    if (!cardElement) return resolve(null);
                    html2canvas(cardElement, { scale: 2, useCORS: true, logging: false })
                        .then(canvas => resolve(canvas.toDataURL('image/jpeg', 0.85)))
                        .catch(err => {
                            console.error(`html2canvas with placeholder failed for SKU: ${product.SKU}. Error:`, err);
                            resolve(null);
                        });
                };
                image.src = imageUrl;
            });
        };
        
        const CARDS_PER_PAGE = 4;
        const totalPages = board.virtualBoard.sections.reduce((acc, section) => acc + Math.ceil(section.skus.length / CARDS_PER_PAGE), 0);
        let currentPage = 0;

        const addHeaderAndFooter = (title: string, pageNum: number) => {
            pdf.setFontSize(10).setFont('helvetica', 'bold');
            pdf.setTextColor('#1E293B');
            pdf.text(title, margin, 10);

            pdf.setFontSize(8).setFont('helvetica', 'normal').setTextColor('#64748B');
            pdf.text(`Page ${pageNum} of ${totalPages}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
            pdf.setDrawColor('#E2E8F0').line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
        };

        try {
            let cardsProcessed = 0;
            const totalCards = board.items.length;
            
            // --- Sections and Products ---
            for (const section of board.virtualBoard.sections) {
                const sectionProducts = board.items.filter(item => section.skus.includes(item.SKU));
                if (sectionProducts.length === 0) continue;

                const numProductPages = Math.ceil(sectionProducts.length / CARDS_PER_PAGE);

                for (let pageIndex = 0; pageIndex < numProductPages; pageIndex++) {
                    currentPage++;
                    if (currentPage > 1) {
                        pdf.addPage();
                    }
                    addHeaderAndFooter(board.virtualBoard.title, currentPage);

                    let yPos = margin + 15;
                    if (pageIndex === 0) { // Only show section header on its first page
                        pdf.setFontSize(18).setFont('helvetica', 'bold').setTextColor('#1E293B');
                        pdf.text(section.title, margin, yPos);
                        yPos += 10;
                        
                        pdf.setFontSize(10).setFont('helvetica', 'italic').setTextColor('#475569');
                        pdf.text(`"${section.mapping}"`, margin, yPos, { maxWidth: usableWidth });
                        yPos += 15;
                    }

                    const cardWidth = (usableWidth - 10) / 2;
                    const cardHeight = cardWidth * 1.25;
                    const productsOnPage = sectionProducts.slice(pageIndex * CARDS_PER_PAGE, (pageIndex + 1) * CARDS_PER_PAGE);

                    for (let i = 0; i < productsOnPage.length; i++) {
                        const product = productsOnPage[i];
                        const colIndex = i % 2;
                        const rowIndex = Math.floor(i / 2);

                        const xPos = margin + colIndex * (cardWidth + 10);
                        const currentYPos = yPos + rowIndex * (cardHeight + 10);

                        const cardJpeg = await renderCardToJpeg(product);
                        cardsProcessed++;
                        setPdfProgress(Math.min(100, (cardsProcessed / totalCards) * 100));

                        if(cardJpeg) {
                            pdf.addImage(cardJpeg, 'JPEG', xPos, currentYPos, cardWidth, cardHeight, undefined, 'FAST');
                        }
                    }
                }
            }
    
            const safeFilename = (board.virtualBoard?.title || 'ghelper-lookbook').replace(/[^a-z0-9]/gi, '_').toLowerCase();
            pdf.save(`${safeFilename}.pdf`);
    
        } catch (e) {
            console.error("Error generating PDF:", e);
            alert("Sorry, there was an error creating the PDF. Please try again.");
        } finally {
            document.body.removeChild(renderContainer);
            setIsPdfExporting(false);
            setPdfProgress(0);
        }
    };

  useEffect(() => {
    let worker: Worker | null = null;
    let objectUrl: string | null = null;

    const setupWorker = async () => {
      try {
        const response = await fetch('./processing.worker.ts');
        if (!response.ok) throw new Error(`Failed to fetch worker script: ${response.statusText}`);
        const workerScript = await response.text();
        const blob = new Blob([workerScript], { type: 'application/javascript' });
        objectUrl = URL.createObjectURL(blob);
        worker = new Worker(objectUrl);

        worker.onmessage = (e: MessageEvent<{ type: string; data?: ProcessedData; message?: string; error?: string }>) => {
          const { type, data, message, error } = e.data;
          if (type === 'status') setLoadingMessage(message || 'Processing data...');
          else if (type === 'processed-data' && data) {
            setProcessedData(data);
            setDataStatus('local');
            setLoadingMessage(`Loaded ${data.products.length} products successfully.`);
            document.getElementById('loader')?.setAttribute('style', 'display: none;');
            worker?.terminate();
            worker = null;
          } else if (type === 'error') {
            console.error('Worker error:', error);
            setLoadingMessage('Error: Could not process the product catalog.');
            worker?.terminate();
            worker = null;
          }
        };

        worker.onerror = (e) => {
          console.error('Unhandled worker error:', e);
          setLoadingMessage('A critical error occurred during data processing.');
          worker?.terminate();
          worker = null;
        };

        const loadProducts = async () => {
          const result = await fetchProducts(setLoadingMessage);
          if (result.data?.length > 0 && worker) {
            setLoadingMessage('Optimizing product data for search...');
            worker.postMessage({ type: 'process-products', products: result.data });
          } else {
            setLoadingMessage('Error: Could not load product catalog. Please refresh the page.');
            worker?.terminate();
            worker = null;
          }
        };
        loadProducts();

      } catch (error) {
        console.error('Failed to set up and run worker:', error);
        setLoadingMessage('A critical error occurred initializing the application.');
      }
    };
    setupWorker();
    return () => {
      worker?.terminate();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, []);

  useEffect(() => {
    const loaderText = document.querySelector('#loader p.text-sm');
    if (loaderText) loaderText.textContent = loadingMessage;
  }, [loadingMessage]);

  const renderContent = () => {
    if (!processedData || dataStatus === 'loading') return null;
    const commonProps = { processedData, onAddToBoard: handleAddToBoard, pricingMode };
    if (activeView === 'assistant') return <ChatView {...commonProps} onAddVirtualBoard={handleAddVirtualBoard} />;
    if (activeView === 'explorer') return <ExplorerView {...commonProps} onPricingModeChange={setPricingMode} />;
    if (activeView === 'alternatives') return <AlternativesView {...commonProps} />;
    if (activeView === 'idea-generator') return <IdeaGeneratorView {...commonProps} onAddVirtualBoard={handleAddVirtualBoard} />;
  };
  
  if (!isAuthenticated) {
    return <Login onLogin={() => setIsAuthenticated(true)} />;
  }
  
  return (
    <div className="flex h-screen flex-col bg-surface-soft text-text-body font-sans overflow-hidden">
        <Header 
            activeView={activeView} 
            onNavigate={setActiveView} 
            dataStatus={dataStatus} 
            productCount={processedData?.products.length || 0}
            boardItemCount={board.items.length}
            onToggleBoard={() => setIsBoardOpen(prev => !prev)}
            isDarkMode={isDarkMode}
            onToggleDarkMode={toggleDarkMode}
        />
        <main className="flex-1 overflow-hidden relative">
            <div className={`h-full transition-all duration-300 ease-in-out ${isBoardOpen ? 'pr-0 md:pr-[384px]' : 'pr-0'}`}>
                {renderContent()}
            </div>
             <BoardsPanel 
                isOpen={isBoardOpen}
                board={board}
                onClose={() => setIsBoardOpen(false)}
                onRemove={handleRemoveFromBoard}
                onDownloadPdf={handleDownloadPdf}
                isPdfExporting={isPdfExporting}
                pdfProgress={pdfProgress}
            />
        </main>
    </div>
  );
};

export default App;
