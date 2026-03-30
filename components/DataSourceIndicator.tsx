import React from 'react';

interface DataSourceIndicatorProps {
  status: 'loading' | 'local';
  productCount: number;
}

const DataSourceIndicator: React.FC<DataSourceIndicatorProps> = ({ status, productCount }) => {
  const getStatusContent = () => {
    switch (status) {
      case 'loading':
        return {
          text: 'Loading Catalog...',
          color: 'text-slate-400',
          icon: (
            <svg className="h-4 w-4 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          ),
          tooltip: 'Loading the complete product catalog into memory.',
        };
      case 'local':
        return {
          text: `Live Catalog (${productCount})`,
          color: 'text-primary-400',
          icon: (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
          ),
          tooltip: `Successfully loaded ${productCount} products from the built-in catalog. The data is complete and up-to-date.`,
        };
    }
  };

  const { text, color, icon, tooltip } = getStatusContent();

  return (
    <div className="group relative flex items-center space-x-2">
      <div className={`flex items-center space-x-1.5 ${color}`}>
          {icon}
          <span className="text-xs font-medium">{text}</span>
      </div>
      <div className="absolute bottom-full right-0 mb-2 w-60 bg-slate-900 text-white text-xs rounded-lg py-1.5 px-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 shadow-lg z-20 pointer-events-none">
        {tooltip}
      </div>
    </div>
  );
};

export default DataSourceIndicator;