import React, { useState } from 'react';
import { ActiveTreeFilters, FilterTree, FilterTreeNode } from '../types';
import { mapColorNameToCss } from '../services/stringUtils';

interface FilterTreeSidebarProps {
  filterTree: FilterTree;
  activeFilters: ActiveTreeFilters;
  onFilterChange: (newFilters: ActiveTreeFilters) => void;
  onPreviewEnter: (node: FilterTreeNode, target: HTMLElement) => void;
  onPreviewLeave: () => void;
}

const ROOT_ICONS: Record<string, React.ReactNode> = {
    'Category': <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>,
    'Color Family': <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" /></svg>,
    'Material': <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>,
    'Imprint Size': <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>,
    'Tags': <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-5 5a2 2 0 01-2.828 0l-7-7A2 2 0 013 8V3z" /></svg>,
};

const ROOT_ORDER = [
    'Category', 'Color Family', 'Material', 'Imprint Size', 'Tags'
];

const NodeDisplay: React.FC<{ node: FilterTreeNode; rootKey: string }> = ({ node, rootKey }) => {
    const pathParts = node.path.split('>');
    if (rootKey === 'Color Family' && pathParts.length === 3) {
        return (
            <div className="flex items-center space-x-2">
                <span className="h-4 w-4 rounded-full border border-slate-300 shadow-inner" style={{ backgroundColor: mapColorNameToCss(node.label) }}/>
                <span>{node.label}</span>
            </div>
        )
    }
    return <>{node.label}</>
};

const TreeNode: React.FC<{
    node: FilterTreeNode;
    filterKey: keyof ActiveTreeFilters;
    activeFilters: ActiveTreeFilters;
    onFilterChange: (newFilters: ActiveTreeFilters) => void;
    onPreviewEnter: (node: FilterTreeNode, target: HTMLElement) => void;
    onPreviewLeave: () => void;
    rootKey: string;
}> = ({ node, filterKey, activeFilters, onFilterChange, onPreviewEnter, onPreviewLeave, rootKey }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const hasChildren = Object.keys(node.children).length > 0;

    const isActive = (activeFilters[filterKey] as string[] || []).includes(node.path);

    const handleToggle = () => {
        const currentValues = (activeFilters[filterKey] as string[]) || [];
        const isParentNode = hasChildren;
        
        let newValues: string[];

        if (isActive) {
            newValues = currentValues.filter(p => !p.startsWith(node.path));
        } else {
            if (isParentNode) {
                 newValues = [...currentValues.filter(p => !p.startsWith(node.path)), node.path];
            } else {
                newValues = [...currentValues, node.path];
            }
        }
        
        onFilterChange({ ...activeFilters, [filterKey]: newValues });
    };

    return (
        <li role="treeitem" aria-expanded={hasChildren ? isExpanded : undefined} aria-selected={isActive}>
            <div className={`flex items-center space-x-1 py-1 pr-1 rounded-md transition-colors ${isActive ? 'bg-primary-50' : 'hover:bg-surface-muted'}`}>
                {hasChildren ? (
                     <button onClick={() => setIsExpanded(!isExpanded)} className="p-0.5 rounded-sm text-text-muted hover:bg-slate-200">
                        <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-90' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                    </button>
                ) : (
                    <div className="w-5 h-5 flex-shrink-0" />
                )}
                <label className="flex-1 flex items-center space-x-2 cursor-pointer text-sm text-text-body">
                    <input
                        type="checkbox"
                        checked={isActive}
                        onChange={handleToggle}
                        className="form-checkbox h-4 w-4 bg-surface border-border-default rounded text-primary-500 focus:ring-primary-500"
                    />
                    <span className="flex-1 select-none"><NodeDisplay node={node} rootKey={rootKey} /></span>
                    <span className={`text-xs px-1.5 py-0.5 rounded-full font-mono ${isActive ? 'bg-primary-200 text-primary-800' : 'bg-surface-muted text-text-muted'}`}>{node.count}</span>
                </label>
                 <button 
                    className="p-1 rounded-md text-text-muted hover:bg-slate-200" 
                    onMouseEnter={(e) => onPreviewEnter(node, e.currentTarget)}
                    onMouseLeave={onPreviewLeave}
                    aria-label={`Preview ${node.label}`}
                >
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                </button>
            </div>
            {isExpanded && hasChildren && (
                <ul role="group" className="pl-4">
                    {(Object.values(node.children) as FilterTreeNode[]).sort((a,b) => b.count - a.count).map(childNode => (
                        <TreeNode key={childNode.path} node={childNode} rootKey={rootKey} filterKey={filterKey} activeFilters={activeFilters} onFilterChange={onFilterChange} onPreviewEnter={onPreviewEnter} onPreviewLeave={onPreviewLeave} />
                    ))}
                </ul>
            )}
        </li>
    );
};


const FilterTreeSidebar: React.FC<FilterTreeSidebarProps> = ({ filterTree, activeFilters, onFilterChange, onPreviewEnter, onPreviewLeave }) => {

    const clearFilters = () => {
        onFilterChange({});
    };

    const hasActiveFilters = Object.values(activeFilters).some(v => (Array.isArray(v) && v.length > 0) || (typeof v === 'string' && v.length > 0));
    
    // Sort categories based on the predefined order
    const sortedFilterTree = Object.entries(filterTree).sort(([a], [b]) => {
        const indexA = ROOT_ORDER.indexOf(a);
        const indexB = ROOT_ORDER.indexOf(b);
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        return indexA - indexB;
    });

    // Special sort for 'Category' root children
    const categoryRootChildren = filterTree['Category'] ? Object.values(filterTree['Category']) : [];
    const categoryOrder = ['Best of Collections', 'Writing Instruments', 'Drinkware', 'Bags', 'Stationery & More', 'Keychains', 'Flashlights', 'Bottle Openers', 'Tech & Office', 'Home & Auto'];
    const sortedCategoryChildren = (categoryRootChildren as FilterTreeNode[]).sort((a,b) => {
        const indexA = categoryOrder.indexOf(a.label);
        const indexB = categoryOrder.indexOf(b.label);
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        return indexA - indexB;
    });


    return (
        <aside className="w-full md:w-80 bg-white border-r border-border-default flex-shrink-0 flex flex-col h-full">
            <div className="p-4 border-b border-border-default">
                 <input
                    type="text"
                    placeholder="Search within explorer..."
                    className="w-full p-2 bg-surface-soft border border-border-default rounded-md text-text-body placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary-500"
                    onChange={(e) => onFilterChange({...activeFilters, search: e.target.value})}
                    value={activeFilters.search || ''}
                />
                {hasActiveFilters && (
                    <button onClick={clearFilters} className="w-full mt-3 text-sm text-center text-primary-600 hover:text-primary-700 font-semibold transition-colors">
                        Clear All Filters
                    </button>
                )}
            </div>
            <div className="flex-grow overflow-y-auto">
                {sortedFilterTree.map(([rootKey, children]) => (
                    <details key={rootKey} className="border-b border-border-default last:border-b-0" open={rootKey === 'Category' || rootKey === 'Color Family'}>
                        <summary className="font-semibold text-text-heading cursor-pointer list-none flex justify-between items-center p-4 hover:bg-surface-soft">
                            <div className="flex items-center space-x-2 text-sm">
                                <span className="text-text-muted">{ROOT_ICONS[rootKey]}</span>
                                <span>{rootKey}</span>
                            </div>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 transition-transform transform details-arrow text-text-muted" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                            </svg>
                            <style>{`details[open] > summary .details-arrow { transform: rotate(180deg); }`}</style>
                        </summary>
                        <div className="px-2 pb-2">
                            <ul role="tree" aria-label={rootKey}>
                                {(rootKey === 'Category' ? sortedCategoryChildren : (Object.values(children) as FilterTreeNode[]).sort((a,b) => b.count - a.count)).map(node => {
                                    const filterKey = 
                                        rootKey === 'Category' ? 'categoryPaths' :
                                        rootKey === 'Material' ? 'materials' :
                                        rootKey === 'Color Family' ? 'colorFamilies' :
                                        rootKey === 'Imprint Size' ? 'imprintSizeBuckets' :
                                        rootKey === 'Tags' ? 'tags' : undefined;

                                    if (!filterKey || (node as FilterTreeNode).count === 0) return null;

                                    return <TreeNode key={(node as FilterTreeNode).path} node={node as FilterTreeNode} rootKey={rootKey} filterKey={filterKey} activeFilters={activeFilters} onFilterChange={onFilterChange} onPreviewEnter={onPreviewEnter} onPreviewLeave={onPreviewLeave} />
                                })}
                            </ul>
                        </div>
                    </details>
                ))}
            </div>
        </aside>
    );
};

export default FilterTreeSidebar;