import { ProcessedProduct } from '../types.ts';

// This service provides utility functions for product-related URLs and images.

// --- Caching ---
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