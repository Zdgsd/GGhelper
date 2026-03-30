import { Product } from '../types.ts';

export interface FetchProductsResult {
  data: Product[];
  source: 'local';
  error?: string;
}

/**
 * Loads products from the static JSONL catalog. This replaces the previous system
 * to provide a simpler and more reliable data source.
 * @param onStatusUpdate A callback to update loading messages in the UI.
 * @returns A promise that resolves with the product data.
 */
export const fetchProducts = async (
    onStatusUpdate: (message: string) => void
): Promise<FetchProductsResult> => {
    try {
        onStatusUpdate('Fetching product catalog...');
        // The user updated the file to goldstar_all_products.json (JSON array)
        const response = await fetch('/goldstar_all_products.json');

        if (!response.ok) {
            throw new Error(`Failed to fetch catalog: ${response.status} ${response.statusText}`);
        }

        onStatusUpdate('Parsing product data...');
        const rawData = await response.json();
        
        if (!Array.isArray(rawData)) {
            throw new Error('Catalog data is not a JSON array');
        }

        const cleanUrl = (img: string) => {
            if (typeof img === 'string' && img.includes('/api/proxy?url=')) {
                try {
                    const urlParam = new URLSearchParams(img.split('?')[1]).get('url');
                    return urlParam || img;
                } catch (e) {
                    return img;
                }
            }
            return img;
        };

        // Map the new JSON structure to the internal Product interface
        const products: Product[] = rawData
            .filter(p => p.sku && p.title) // Only include valid products
            .map(p => ({
                url: p.url,
                slug: p.slug,
                title: p.title,
                sku: p.sku,
                breadcrumbs: p.breadcrumbs || [],
                category: p.category || '',
                description_short: p.description_short || '',
                description_full: p.description_full || '',
                available_colors: p.available_colors || [],
                colorVariants: (p.colorVariants || []).map((cv: any) => ({
                    ...cv,
                    imageUrl: cleanUrl(cv.imageUrl)
                })),
                pricing: p.pricing || [],
                images: (p.images || []).map(cleanUrl),
                details: p.details || p.product_details || {},
                production_time: p.production_time || null,
                features: p.features || [],
                documents: p.documents || p.certificates || []
            }));

        onStatusUpdate(`Loaded ${products.length} products.`);
        return { data: products, source: 'local' };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error('Failed to load products from JSON:', error);
        onStatusUpdate(`Error: Could not load product catalog. Please check the console.`);
        return { data: [], source: 'local', error: `Could not load product catalog: ${errorMessage}` };
    }
};