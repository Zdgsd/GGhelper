import React, { useState } from 'react';
// FIX: Replaced 'ActiveFilters' with 'ActiveTreeFilters' and removed 'FilterOptions' which is not exported from types.
import { ActiveTreeFilters } from '../types';

// FIX: Locally define FilterOptions to be compatible with ActiveTreeFilters, as it's not an exported type.
// This defines filter categories, which all have string array values.
type FilterOptions = Partial<Record<keyof Omit<ActiveTreeFilters, 'search'>, string[]>>;


interface FilterSidebarProps {
  filterOptions: FilterOptions;
  // FIX: Use ActiveTreeFilters as suggested by the error message.
  activeFilters: ActiveTreeFilters;
  onFilterChange: (newFilters: ActiveTreeFilters) => void;
  productCount: number;
}

const FilterSidebar: React.FC<FilterSidebarProps> = ({ filterOptions, activeFilters, onFilterChange, productCount }) => {
  // FIX: `activeFilters.search` is a string, not an array.
  const [searchTerm, setSearchTerm] = useState(activeFilters.search || '');

  // FIX: Update category to be a key of FilterOptions for type safety.
  const handleCheckboxChange = (category: keyof FilterOptions, value: string) => {
    // FIX: Accessing activeFilters with a typed key is now safe.
    const currentValues = activeFilters[category] || [];
    const newValues = currentValues.includes(value)
      ? currentValues.filter(v => v !== value)
      : [...currentValues, value];
    
    const newFilters = { ...activeFilters };
    if (newValues.length === 0) {
      delete newFilters[category];
    } else {
      newFilters[category] = newValues;
    }
    onFilterChange(newFilters);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
  };
  
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newFilters = { ...activeFilters };
    // FIX: `newFilters.search` should be a string.
     if (searchTerm.trim() === '') {
        delete newFilters.search;
    } else {
        newFilters.search = searchTerm.trim();
    }
    onFilterChange(newFilters);
  };

  const clearFilters = () => {
    setSearchTerm('');
    onFilterChange({});
  };

  // FIX: Replaced `Object.values` with a type-safe `Object.keys` approach to prevent errors on index-signature types where values are inferred as `unknown`.
  // FIX: Updated logic to be type-safe with ActiveTreeFilters, which has mixed value types (string | string[]).
  const hasActiveFilters = Object.entries(activeFilters).some(([, value]) => {
      if (typeof value === 'string') return value.length > 0;
      if (Array.isArray(value)) return value.length > 0;
      return false;
  });

  return (
    <aside className="w-full md:w-80 bg-white border-r border-border-default flex-shrink-0 flex flex-col h-full">
      <div className="p-4 border-b border-border-default">
        <h2 className="text-xl font-bold font-display text-text-heading">Product Explorer</h2>
        <p className="text-sm text-text-muted mt-1">{productCount} products found</p>
      </div>
      <div className="p-4 border-b border-border-default">
         <form onSubmit={handleSearchSubmit}>
            <input
              type="text"
              value={searchTerm}
              onChange={handleSearchChange}
              placeholder="Search by SKU or Title..."
              className="w-full p-2 bg-surface-soft border border-border-default rounded-md text-text-body placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
         </form>
         {hasActiveFilters && (
            <button onClick={clearFilters} className="w-full mt-3 text-sm text-center text-primary-600 hover:text-primary-700 font-semibold transition-colors">
                Clear All Filters
            </button>
         )}
      </div>
      <div className="flex-grow overflow-y-auto">
        {/* FIX: Replaced `Object.entries` with `Object.keys` to safely iterate over the `filterOptions` object, which has an index signature. This prevents TypeScript from inferring values as `unknown`. */}
        {/* FIX: Cast keys for type-safe iteration. */}
        {(Object.keys(filterOptions) as Array<keyof FilterOptions>).map((category) => (
          <details key={category} className="p-4 border-b border-border-default" open>
            <summary className="font-semibold text-text-heading cursor-pointer list-none flex justify-between items-center">
                {category}
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 transition-transform transform details-arrow" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
                <style>{`details[open] .details-arrow { transform: rotate(180deg); }`}</style>
            </summary>
            <div className="mt-3 space-y-2 max-h-60 overflow-y-auto pr-2">
              {(filterOptions[category] || []).map(value => (
                <label key={value} className="flex items-center space-x-2 cursor-pointer text-sm text-text-muted hover:text-text-heading">
                  <input
                    type="checkbox"
                    checked={(activeFilters[category] || []).includes(value)}
                    onChange={() => handleCheckboxChange(category, value)}
                    className="form-checkbox h-4 w-4 bg-surface border-border-default rounded text-primary-500 focus:ring-primary-500"
                  />
                  <span>{value}</span>
                </label>
              ))}
            </div>
          </details>
        ))}
      </div>
    </aside>
  );
};

export default FilterSidebar;
