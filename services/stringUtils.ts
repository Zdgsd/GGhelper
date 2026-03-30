import { ProcessedProduct, RefineFilter } from '../types.ts';

// This service provides various utility functions for string manipulation,
// product URLs, color mapping, etc.

// --- URL Generation ---
// Cache for product page URLs to avoid re-computation.
const pageUrlCache = new Map<string, string>();


/**
 * Generates the URL for a product's page on the Simply Goldstar website.
 * This function is robustly designed to handle various URL formats from the data
 * and prevent invalid URLs from being generated.
 * @param product - An object containing the product's SKU and optional URL.
 * @returns The full URL to the product page.
 */
export const getProductPageUrl = (product: { SKU: string; URL?: string }): string => {
    if (pageUrlCache.has(product.SKU)) {
        return pageUrlCache.get(product.SKU)!;
    }

    let url: string;
    const fallbackUrl = `https://www.simplygoldstar.com/na/en_us/search?main_filter=sku&search_query=${encodeURIComponent(product.SKU)}`;

    if (product.URL && product.URL.trim()) {
        const productUrl = product.URL.trim();
        // Check if it's already an absolute URL
        if (productUrl.startsWith('http://') || productUrl.startsWith('https://')) {
            try {
                // Validate that it's a structurally valid URL
                new URL(productUrl);
                url = productUrl;
            } catch (e) {
                // It starts with http(s) but is malformed, so fallback to search.
                console.warn(`Invalid absolute URL in product data for SKU ${product.SKU}: "${productUrl}"`);
                url = fallbackUrl;
            }
        } else {
            // Assume it's a relative path and construct the full URL
            const path = productUrl.startsWith('/') ? productUrl : `/${productUrl}`;
            url = `https://www.simplygoldstar.com${path}`;
        }
    } else {
      // product.URL is missing, empty, or just whitespace
      url = fallbackUrl;
    }
    
    pageUrlCache.set(product.SKU, url);
    return url;
};


// --- String Manipulation ---

/**
 * Escapes characters in a string that have special meaning in a regular expression.
 * @param str The string to escape.
 * @returns The escaped string.
 */
export const escapeRegExp = (str: string): string => {
    // This escapes: . * + ? ^ $ { } ( ) | [ ] \
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // $& means the whole matched string
};

/**
 * A simple singularization function for English words. Handles common cases.
 * @param word The word to singularize (e.g., "pens").
 * @returns The singular form of the word (e.g., "pen").
 */
// Fix: Added and exported the 'singularize' function.
export const singularize = (word: string): string => {
  if (!word) return '';
  const lowerWord = word.toLowerCase();
  
  if (lowerWord.endsWith('ies') && lowerWord.length > 3) {
    return lowerWord.slice(0, -3) + 'y';
  }
  if (lowerWord.endsWith('es') && ['s', 'x', 'z', 'ch', 'sh'].some(ending => lowerWord.endsWith(ending + 'es'))) {
    return lowerWord.slice(0, -2);
  }
  if (lowerWord.endsWith('s') && !lowerWord.endsWith('ss') && lowerWord.length > 2) {
    return lowerWord.slice(0, -1);
  }
  
  return lowerWord;
};

/**
 * Capitalizes the first letter of a string.
 * @param s The string to capitalize.
 * @returns The capitalized string.
 */
// Fix: Added and exported the 'capitalize' function.
export const capitalize = (s: string): string => {
    if (!s) return '';
    return s.charAt(0).toUpperCase() + s.slice(1);
};


// --- Color Utilities ---

const colorFamilies: Record<string, string[]> = {
    "Reds & Pinks": ["Red", "Crimson", "Scarlet", "Ruby", "Maroon", "Burgundy", "Pink", "Hot Pink", "Fuchsia", "Rose", "Blush", "Coral", "Magenta", "Salmon", "Cerise"],
    "Blues & Cyans": ["Blue", "Navy", "Royal Blue", "Sky Blue", "Baby Blue", "Cyan", "Teal", "Aqua", "Turquoise", "Cerulean", "Electric Blue", "Indigo", "Azure"],
    "Greens": ["Green", "Lime", "Olive", "Emerald", "Mint", "Forest Green", "Seafoam", "Sage", "Chartreuse", "Hunter Green", "Kelly Green"],
    "Yellows & Golds": ["Yellow", "Gold", "Mustard", "Lemon", "Amber", "Canary", "Sunflower", "Goldenrod", "Ochre", "Honey"],
    "Oranges": ["Orange", "Tangerine", "Pumpkin", "Coral Orange", "Peach", "Apricot", "Copper", "Burnt Orange"],
    "Purples": ["Purple", "Violet", "Lavender", "Lilac", "Plum", "Orchid", "Amethyst", "Mauve", "Eggplant"],
    "Neutrals": ["Black", "White", "Gray", "Grey", "Charcoal", "Silver", "Ivory", "Cream", "Stone", "Ash"],
    "Earth Tones": ["Brown", "Tan", "Beige", "Wood", "Cork", "Mocha", "Walnut", "Chestnut", "Sand", "Khaki", "Terracotta"],
    "Other / Specialty": ["Transparent", "Clear", "Neon", "Metallic", "Holographic", "Glitter", "Pearl", "Iridescent", "Multi-Color", "Assortment"]
};

// Create a reverse map for faster lookups
const colorToFamilyMap = new Map<string, string>();
Object.entries(colorFamilies).forEach(([family, colors]) => {
    colors.forEach(color => colorToFamilyMap.set(color.toLowerCase(), family));
});

export const colorFamilyOf = (colorName: string): string => {
    if (!colorName) return 'Other / Specialty';
    const lowerColorName = colorName.toLowerCase();

    // Check for an exact match first for performance
    if (colorToFamilyMap.has(lowerColorName)) {
        return colorToFamilyMap.get(lowerColorName)!;
    }
    
    // If no exact match, check if the colorName CONTAINS a known color keyword
    // This handles cases like "Royal Blue Trim"
    for (const [color, family] of colorToFamilyMap.entries()) {
        if (lowerColorName.includes(color)) {
            return family;
        }
    }
    
    return 'Other / Specialty';
};

const colorMap: Record<string, string> = {
    'red': '#ef4444',
    'blue': '#3b82f6',
    'green': '#22c55e',
    'yellow': '#eab308',
    'orange': '#f97316',
    'purple': '#8b5cf6',
    'pink': '#ec4899',
    'brown': '#78350f',
    'black': '#1e293b',
    'white': '#ffffff',
    'gray': '#64748b',
    'grey': '#64748b',
    'silver': '#d1d5db',
    'gold': '#f59e0b',
    'navy': '#000080',
    'royal blue': '#4169e1',
    'royal': '#4169e1',
    'lime': '#84cc16',
    'teal': '#14b8a6',
    'maroon': '#800000',
    'beige': '#f5f5dc',
    'tan': '#d2b48c',
    'cream': '#fffdd0',
    'ivory': '#fffff0',
    'charcoal': '#36454f',
    'cyan': '#06b6d4',
    'magenta': '#d946ef',
    'indigo': '#4f46e5',
    'violet': '#7c3aed',
    'clear': '#ffffff', 
    'transparent': 'transparent',
    'assortment': '#d1d5db',
    'burgundy': '#800020',
    'crimson': '#DC143C',
    'scarlet': '#FF2400',
    'ruby': '#E0115F',
    'rose': '#FF007F',
    'coral': '#FF7F50',
    'salmon': '#FA8072',
    'sky blue': '#87CEEB',
    'aqua': '#00FFFF',
    'turquoise': '#40E0D0',
    'emerald': '#50C878',
    'mint': '#3EB489',
    'olive': '#808000',
    'mustard': '#FFDB58',
    'amber': '#FFBF00',
    'peach': '#FFE5B4',
    'lavender': '#E6E6FA',
    'plum': '#DDA0DD',
};

export const mapColorNameToCss = (colorName: string): string => {
    if (!colorName) return '#e2e8f0';

    const lowerColorName = colorName.toLowerCase();
    
    // Check for exact matches first
    if(colorMap[lowerColorName]) {
        return colorMap[lowerColorName];
    }

    const priorityKeywords = ['royal blue', 'sky blue', 'royal', 'navy', 'lime', 'teal', 'charcoal', 'maroon', 'indigo', 'violet', 'silver', 'gold', 'burgundy', 'crimson', 'scarlet', 'ruby', 'rose', 'coral', 'salmon', 'aqua', 'turquoise', 'emerald', 'mint', 'olive', 'mustard', 'amber', 'peach', 'lavender', 'plum'];
    for (const keyword of priorityKeywords) {
        if (lowerColorName.includes(keyword)) return colorMap[keyword];
    }
    
    for (const color in colorMap) {
        if (lowerColorName.includes(color)) return colorMap[color];
    }
    
    if (lowerColorName.includes('light')) return '#60a5fa';
    if (lowerColorName.includes('dark')) return '#1e40af';

    return '#e2e8f0'; 
};

// --- Query Parsing Utilities ---

export const parseRefineQuery = (query: string): RefineFilter[] => {
    const filters: RefineFilter[] = [];
    let remainingQuery = ` ${query.toLowerCase()} `;

    const COMPARATOR_MAP = {
        larger: { comp: 'larger', attr: 'imprint' },
        bigger: { comp: 'larger', attr: 'imprint' },
        smaller: { comp: 'smaller', attr: 'imprint' },
        different: { comp: 'different', attr: 'color' },
    };
    
    for (const phrase in COMPARATOR_MAP) {
        if (remainingQuery.includes(` ${phrase} `)) {
            const { comp, attr } = COMPARATOR_MAP[phrase as keyof typeof COMPARATOR_MAP];
            filters.push({ type: 'comparison', comparator: comp as any, attribute: attr as any });
            remainingQuery = remainingQuery.replace(` ${phrase} `, ' ');
            remainingQuery = remainingQuery.replace(/\s(imprint|area|color)\s/g, ' ');
        }
    }

    const keywords = remainingQuery.trim().split(/\s+/).filter(Boolean);
    keywords.forEach(term => filters.push({ type: 'keyword', term }));

    return filters;
};