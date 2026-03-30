import { ProcessedProduct } from '../types.ts';
import { singularize } from './stringUtils.ts';

// A set of common, low-information words to ignore during title comparison,
// allowing the algorithm to focus on key brand/collection names.
const TITLE_STOP_WORDS = new Set(['a', 'an', 'the', 'with', 'and', 'pen', 'w/', 'for', 'w', '-', 'laser']);

/**
 * Calculates a similarity score between two products based on various attributes.
 * @param target The product to find alternatives for.
 * @param candidate A potential alternative product.
 * @returns A numeric score representing the similarity.
 */
export const calculateSimilarity = (target: ProcessedProduct, candidate: ProcessedProduct): number => {
    let score = 0;

    // 1. Title Similarity (High Importance)
    // We tokenize the titles, remove stop words, and count the overlapping words.
    const tokenize = (title: string): string[] =>
        title.toLowerCase().split(/[\s,.-]+/)
             .filter(word => word.length > 2 && !TITLE_STOP_WORDS.has(word))
             .map(word => singularize(word));
    
    const targetTokens = tokenize(target.Title);
    const candidateTokens = tokenize(candidate.Title);
    const targetSet = new Set(targetTokens);
    const candidateSet = new Set(candidateTokens);
    const titleIntersection = new Set([...targetSet].filter(x => candidateSet.has(x)));
    
    // Huge bonus for shared collection names like 'Islander' or 'Ellipse'
    if (titleIntersection.size > 0) {
        score += titleIntersection.size * 150;
        
        // Bonus for sharing the first word (often the collection name)
        if (targetTokens[0] === candidateTokens[0]) {
            score += 600;
        }
        
        // Bonus for sharing the first two words
        if (targetTokens.length > 1 && candidateTokens.length > 1 && targetTokens[1] === candidateTokens[1]) {
            score += 400;
        }
    }

    // 2. Category Similarity (Medium Importance)
    const categoryIntersection = target.categories.filter(c => candidate.categories.includes(c));
    score += categoryIntersection.length * 40;
    
    // 3. Material Similarity (Medium Importance)
    const materialIntersection = target.materials.filter(m => candidate.materials.includes(m));
    score += materialIntersection.length * 60;

    // 4. Tag Similarity (e.g., stylus, gel, eco-friendly) (Medium Importance)
    const importantTags = ['stylus', 'gel', 'ballpoint', 'eco-friendly', 'luxury', 'made-in-usa', 'softy', 'metallic'];
    const targetTags = target.tags.filter(t => importantTags.includes(t));
    const candidateTags = candidate.tags.filter(t => importantTags.includes(t));
    const tagIntersection = targetTags.filter(t => candidateTags.includes(t));
    score += tagIntersection.length * 50;

    // 5. Imprint Method Similarity (Low-Medium Importance)
    const imprintIntersection = target.imprintMethods.filter(i => candidate.imprintMethods.includes(i));
    score += imprintIntersection.length * 20;

    return score;
};


/**
 * Finds the most relevant alternatives for a given product by first ensuring
 * category cohesion and then scoring based on finer details. Includes a fallback
 * to search all products if the initial category search is too restrictive.
 * @param targetProduct The product for which to find alternatives.
 * @param allProducts The entire catalog of products to search within.
 * @param maxResults The maximum number of alternatives to return.
 * @param options An object with optional parameters, e.g., { deduplicate: boolean }.
 * @returns An array of the most similar products.
 */
export const findSimilarProducts = (
    targetProduct: ProcessedProduct,
    allProducts: ProcessedProduct[],
    maxResults: number = 20,
    options: { deduplicate: boolean } = { deduplicate: true }
): ProcessedProduct[] => {
    const targetFamilyBaseSku = targetProduct.baseSku;
    const targetCategories = new Set(targetProduct.categories);
    const MIN_CATEGORY_RESULTS = 5; // Minimum number of results to consider the category search sufficient.

    // --- Primary Strategy: Category Cohesion ---
    // Pre-filter to only include candidates that share at least one category.
    let potentialCandidates = allProducts.filter(p => {
        if (p.SKU === targetProduct.SKU) return false; // Exclude the exact same product
        return p.categories.some(c => targetCategories.has(c));
    });

    // --- Fallback Strategy: If Category Cohesion is too restrictive, broaden the search ---
    if (potentialCandidates.length < MIN_CATEGORY_RESULTS) {
        console.warn(`Category-cohesive search for ${targetProduct.SKU} yielded only ${potentialCandidates.length} results. Falling back to searching all products.`);
        // Exclude only the target product's direct family.
        potentialCandidates = allProducts.filter(p => p.SKU !== targetProduct.SKU);
    }

    const scoredProducts = potentialCandidates
        .map(candidate => ({
            product: candidate,
            score: calculateSimilarity(targetProduct, candidate),
        }))
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score);

    if (!options.deduplicate) {
        return scoredProducts.slice(0, maxResults).map(item => item.product);
    }
    
    // De-duplicate by base SKU, keeping only the highest-scoring representative for each family.
    const uniqueBaseSkuProducts = new Map<string, typeof scoredProducts[0]>();
    for (const item of scoredProducts) {
        const baseSku = item.product.baseSku;
        if (!uniqueBaseSkuProducts.has(baseSku) || item.score > uniqueBaseSkuProducts.get(baseSku)!.score) {
            uniqueBaseSkuProducts.set(baseSku, item);
        }
    }

    return Array.from(uniqueBaseSkuProducts.values())
        .sort((a, b) => b.score - a.score) // Re-sort after de-duplication
        .slice(0, maxResults)
        .map(item => item.product);
};
