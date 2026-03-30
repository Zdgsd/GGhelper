import { ProcessedProduct } from '../types.ts';

/**
 * Escapes characters in a string that have special meaning in a regular expression.
 * @param str The string to escape.
 * @returns The escaped string.
 */
const escapeRegExp = (str: string): string => {
    // This escapes: . * + ? ^ $ { } ( ) | [ ] \
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // $& means the whole matched string
};

/**
 * A robust product identification engine that scores each product based on how
 * well its identifiers (SKU, title) are represented in the user's query.
 *
 * @param query The user's full, unmodified search query.
 * @param products The list of all products to search within.
 * @returns A sorted array of products and their relevance scores.
 */
export const findProductMatches = (
    query: string,
    products: ProcessedProduct[]
): { product: ProcessedProduct; score: number }[] => {
    const lowerQuery = query.toLowerCase();
    
    if (!lowerQuery.trim()) {
        return [];
    }

    const scoredProducts = products.map(p => {
        let score = 0;
        const lowerSku = p.SKU.toLowerCase();
        const lowerTitle = p.Title.toLowerCase();

        // --- Priority 1: Exact SKU match within the query ---
        // Use word boundaries to prevent partial matches.
        // **FIX**: Escape the SKU to prevent regex errors if it contains special characters.
        const skuRegex = new RegExp(`\\b${escapeRegExp(lowerSku)}\\b`);
        if (skuRegex.test(lowerQuery)) {
            score += 1000;
        }

        // --- Priority 2: Title keyword matching ---
        // Create a set of significant words from the product title.
        const titleTokens = new Set(
            lowerTitle.split(/\s+/)
            .filter(t => t.length > 2 && !/pen|stylus|bottle|w|oz/.test(t)) // Filter out generic words
        );

        if (titleTokens.size > 0) {
            let matchedTokens = 0;
            titleTokens.forEach(token => {
                // Use word boundaries for title tokens as well to increase precision
                // **FIX**: Escape the token to prevent regex errors.
                const tokenRegex = new RegExp(`\\b${escapeRegExp(token)}\\b`);
                if (tokenRegex.test(lowerQuery)) {
                    matchedTokens++;
                    score += 30; // Base score for each matched token
                }
            });

            // Huge bonus if all significant title words are found in the query
            if (matchedTokens > 0 && matchedTokens === titleTokens.size) {
                score += 500;
            }
        }
        
        // --- Priority 3: Full title phrase match (less likely but powerful) ---
        if (lowerQuery.includes(lowerTitle)) {
            score += 200;
        }

        return { product: p, score };
    });

    return scoredProducts
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score);
};