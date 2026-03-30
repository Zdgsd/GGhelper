export type PricingMode = 'net' | 'list';

export interface PricingTier {
  qty: number;
  price: number;
}

// Raw product data from the JSONL file
export interface Product {
  url: string;
  slug: string;
  title: string | null;
  sku: string | null;
  breadcrumbs: string[];
  category: string | null;
  description_short: string | null;
  description_full: string | null;
  available_colors: string[];
  colorVariants: {
    name: string;
    imageUrl: string;
    swatchUrl: string;
  }[];
  pricing: PricingTier[];
  images: string[];
  details: Record<string, string>;
  production_time: string | null;
  features: string[];
  documents: string[];
}

// Product data after processing in the worker
export interface ProcessedProduct {
  SKU: string;
  Title: string;
  Image?: string;
  URL?: string;
  ShortDescription: string;
  searchableText: string;
  categoryPath: string;
  categories: string[];
  materials: string[];
  colors: string[];
  imprintMethods: string[];
  tags: string[];
  imprintAreaString?: string;
  imprintAreaSqIn?: number;
  baseSku: string;
  color_image_map?: Record<string, string>;
  product_details: Record<string, string>;
  pricing: PricingTier[];
}

export interface AttributeKeywords {
    category: Set<string>;
    material: Set<string>;
    color: Set<string>;
    imprintMethod: Set<string>;
    tag: Set<string>;
}

// --- New Types for Filter Tree ---
export interface FilterTreeNode {
    label: string;
    path: string; // e.g., "Category>Drinkware>Bottles"
    children: Record<string, FilterTreeNode>;
    count: number;
    exampleSkus: string[];
}

export interface FilterTree {
    [rootKey: string]: Record<string, FilterTreeNode>;
}

export interface ActiveTreeFilters {
    search?: string;
    categoryPaths?: string[];
    materials?: string[];
    exactColors?: string[];
    colorFamilies?: string[];
    imprintSizeBuckets?: string[];
    tags?: string[];
}


// The complete dataset after processing
export interface ProcessedData {
  products: ProcessedProduct[];
  attributeKeywords: AttributeKeywords;
  productIndex: Map<string, number[]>;
  filterTree: FilterTree;
}

// --- Query & Filter Types ---
export type KeywordFilter = { type: 'keyword'; term: string };
export type ComparisonFilter = {
    type: 'comparison';
    comparator: 'larger' | 'smaller' | 'different';
    attribute: 'imprint' | 'color';
};
export type RefineFilter = KeywordFilter | ComparisonFilter;


// --- AI & Chat Types ---

export interface WebSource {
    uri: string;
    title: string;
}

export interface AiResponseItem {
    sku: string;
    summary: string;
    focusAttribute?: string;
    focusValue?: string | number | boolean;
    keySpecifications?: { name: string; value: string | number | boolean }[];
    provenance?: { productIndex: number; field: string; excerpt: string }[];
    notes?: string;
}

export interface AiVirtualBoardSection {
  title: string;
  skus: string[];
  mapping: string;
}

export interface AiVirtualBoard {
    title: string;
    creativeRationale: string;
    sections: AiVirtualBoardSection[];
}

export interface AiResponse {
    type: 'list' | 'single' | 'virtualBoard' | 'command' | 'failure';
    items?: AiResponseItem[];
    virtualBoard?: AiVirtualBoard;
    command?: string;
    meta?: {
        message: string;
        [key: string]: any;
    };
    sources?: WebSource[];
}

export interface ChatMessage {
    id: string;
    role: 'user' | 'model';
    content: string | AiResponse;
    sources?: WebSource[];
}