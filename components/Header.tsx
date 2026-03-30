import React, { useState } from 'react';
import DataSourceIndicator from './DataSourceIndicator';
// Removed PricingToggle import as pricing is being removed.
// import PricingToggle from './PricingToggle.tsx';
// import { PriceType } from '../types.ts';

type View = 'assistant' | 'explorer' | 'alternatives' | 'idea-generator';

interface HeaderProps {
    activeView: View;
    onNavigate: (view: View) => void;
    dataStatus: 'loading' | 'local';
    productCount: number;
    boardItemCount: number;
    onToggleBoard: () => void;
    isDarkMode: boolean;
    onToggleDarkMode: () => void;
}

const Header: React.FC<HeaderProps> = ({ activeView, onNavigate, dataStatus, productCount, boardItemCount, onToggleBoard, isDarkMode, onToggleDarkMode }) => {
    
    const [searchTerm, setSearchTerm] = useState('');

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (searchTerm.trim()) {
            // A bit of a hack: navigate to explorer and rely on it picking up the search term from a shared state or query param.
            // For now, we just navigate. A more robust solution would involve a global state management for search.
            onNavigate('explorer');
        }
    };

    const navItems: { id: View, label: string }[] = [
        { id: 'assistant', label: 'AI Assistant' },
        { id: 'explorer', label: 'Product Explorer' },
        { id: 'alternatives', label: 'Alternatives Finder' },
        { id: 'idea-generator', label: 'Idea Generator' },
    ];

    const baseNavItemClasses = "px-3 py-1.5 text-sm font-medium rounded-md transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 focus:ring-offset-white";
    const activeNavItemClasses = "bg-primary/10 text-primary shadow-sm";
    const inactiveNavItemClasses = "text-text-muted hover:bg-surface-muted hover:text-text-body";

    return (
        <header className="relative bg-surface p-3 border-b border-border-default shadow-sm flex items-center justify-between sticky top-0 z-20 h-16">
            {/* Left Section */}
            <div className="flex items-center space-x-3">
                 <div className="h-8 w-8 bg-primary-500 rounded-lg flex items-center justify-center text-white font-bold text-xl leading-none">
                    g
                 </div>
                <h1 className="text-xl font-bold font-display text-text-heading">
                    GHelper
                </h1>
                <DataSourceIndicator 
                    status={dataStatus} 
                    productCount={productCount} 
                />
            </div>

            {/* Center Section */}
             <div className="absolute left-1/2 -translate-x-1/2 bg-surface p-1 rounded-lg border border-border-default shadow-sm">
                <nav className="flex space-x-1">
                     {navItems.map(item => (
                        <button
                            key={item.id}
                            onClick={() => onNavigate(item.id)}
                            className={`${baseNavItemClasses} ${activeView === item.id ? activeNavItemClasses : inactiveNavItemClasses}`}
                            aria-current={activeView === item.id}
                        >
                            {item.label}
                        </button>
                     ))}
                </nav>
            </div>

            {/* Right Section */}
            <div className="flex items-center space-x-4">
                <button 
                    onClick={onToggleDarkMode}
                    className="p-2 rounded-lg bg-surface-soft hover:bg-surface-muted border border-border-default transition-colors text-text-muted hover:text-text-heading"
                    title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
                >
                    {isDarkMode ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 6.343l-.707-.707M12 5a7 7 0 100 14 7 7 0 000-14z" />
                        </svg>
                    ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                        </svg>
                    )}
                </button>
                <button onClick={onToggleBoard} className="flex items-center space-x-2 px-4 py-2 bg-surface-soft hover:bg-surface-muted border border-border-default rounded-lg transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                    <span className="text-sm font-semibold text-text-body">Board</span>
                    {boardItemCount > 0 && <span className="text-xs font-bold bg-primary-500 text-white rounded-full h-5 w-5 flex items-center justify-center">{boardItemCount}</span>}
                </button>
            </div>
        </header>
    );
};

export default Header;
