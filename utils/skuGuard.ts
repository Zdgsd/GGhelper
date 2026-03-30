import { ProcessedProduct, AiResponse } from '../types.ts';

/**
 * Builds a whitelist of all valid SKUs and base SKUs from the product data.
 * SKUs are canonicalized to uppercase for consistent matching.
 * @param products - The array of all processed products.
 * @returns A Set containing all unique, uppercased SKUs and base SKUs.
 */
export const buildSkuWhitelist = (products: ProcessedProduct[]): Set<string> => {
  const whitelist = new Set<string>();
  products.forEach(product => {
    if (product.SKU) {
      whitelist.add(product.SKU.toUpperCase());
    }
    if (product.baseSku) {
      whitelist.add(product.baseSku.toUpperCase());
    }
  });
  return whitelist;
};


/**
 * Validates a parsed AI response object to ensure it only contains whitelisted SKUs.
 * @param response - The parsed AiResponse object from the model.
 * @param whitelist - A Set of known, valid SKUs (should be uppercase).
 * @returns An object containing a list of any unknown SKUs found.
 */
export const validateSkusInResponse = (
  response: AiResponse,
  whitelist: Set<string>
): { unknownSkus: string[] } => {
  const unknownSkus = new Set<string>();

  const checkSku = (sku: string) => {
    if (sku && !whitelist.has(sku.toUpperCase())) {
      unknownSkus.add(sku);
    }
  };

  if (response.items) {
    response.items.forEach(item => checkSku(item.sku));
  }

  // Fix: The 'skus' property is on each section within the virtual board, not on the virtual board object itself.
  if (response.virtualBoard && response.virtualBoard.sections) {
    response.virtualBoard.sections.forEach(section => {
      if (section.skus) {
        section.skus.forEach(checkSku);
      }
    });
  }

  return { unknownSkus: Array.from(unknownSkus) };
};