// This is now a plain JavaScript worker. All type annotations from external files are removed
// to prevent "import" statement errors when the worker is loaded as a script.
// We add a reference to the webworker lib for TypeScript to understand globals like 'self'.
/// <reference lib="webworker" />

// --- Utility Functions ---

const singularize = (word) => {
    if (!word) return '';
    const lowerWord = word.toLowerCase();
    if (lowerWord.endsWith('ies') && lowerWord.length > 3) return lowerWord.slice(0, -3) + 'y';
    if (lowerWord.endsWith('es') && ['s', 'x', 'z', 'ch', 'sh'].some(ending => lowerWord.endsWith(ending + 'es'))) return lowerWord.slice(0, -2);
    if (lowerWord.endsWith('s') && !lowerWord.endsWith('ss') && lowerWord.length > 2) return lowerWord.slice(0, -1);
    return lowerWord;
};

const capitalize = (s) => {
    if (!s) return '';
    if (s.toLowerCase() === 'usa') return 'USA';
    return s.split(/[\s-]/).map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
};

const imprintBucketOf = (sqIn) => {
    if (sqIn === undefined || sqIn === null) return 'Unknown';
    if (sqIn < 6) return 'Small';
    if (sqIn < 15) return 'Medium';
    return 'Large';
}

const colorFamilies = {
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

const colorToFamilyMap = new Map();
Object.entries(colorFamilies).forEach(([family, colors]) => {
    colors.forEach(color => colorToFamilyMap.set(color.toLowerCase(), family));
});

const colorFamilyOf = (colorName) => {
    if (!colorName) return 'Other / Specialty';
    const lowerColorName = colorName.toLowerCase();

    if (colorToFamilyMap.has(lowerColorName)) {
        return colorToFamilyMap.get(lowerColorName);
    }
    
    // Handle cases like "Royal Blue" from "Royal Blue Trim"
    for (const [color, family] of colorToFamilyMap.entries()) {
        if (lowerColorName.includes(color)) {
            return family;
        }
    }
    
    return 'Other / Specialty';
};

const materialFamilyOf = (material) => {
    const m = material.toLowerCase();
    if (m.includes('metal') || m.includes('steel') || m.includes('aluminum')) return 'Metals';
    if (m.includes('plastic') || m.includes('abs') || m.includes('poly')) return 'Plastics';
    if (m.includes('wood') || m.includes('bamboo') || m.includes('cork')) return 'Natural & Wood';
    if (m.includes('fabric') || m.includes('cotton') || m.includes('jute') || m.includes('canvas')) return 'Fabrics';
    if (m.includes('paper') || m.includes('cardboard')) return 'Paper';
    if (m.includes('ceramic') || m.includes('glass')) return 'Ceramic & Glass';
    return 'Other';
};

const drinkwareSizeOf = (details) => {
    const sizeString = details?.['Capacity/Size'] || '';
    const matches = sizeString.match(/(\d+)\s*oz/i);
    if (matches && matches[1]) {
        const oz = parseInt(matches[1], 10);
        if (oz < 16) return 'Under 16 oz';
        if (oz <= 20) return '16 oz - 20 oz';
        if (oz <= 30) return '21 oz - 30 oz';
        return 'Over 30 oz';
    }
    return null;
}

const parsePricing = (pricingTables) => {
    return {};
};

const extractAndClean = (value, singularizeValue = true) => {
    if (typeof value !== 'string' || !value) return [];
    return value.split(/,|\|/)
        .map(s => s.trim())
        .filter(Boolean)
        .map(s => singularizeValue ? singularize(s.toLowerCase()) : s.toLowerCase());
};

const parseImprintArea = (productDetails) => {
    const areaString = productDetails?.['Imprint Area'];
    if (!areaString) return {};
    let matches;
    matches = areaString.match(/(\d*\.?\d+)\s*["”']?\s*[Ww]\s*x\s*(\d*\.?\d+)\s*["”']?\s*[Hh]/);
    if (matches && matches[1] && matches[2]) {
        const width = parseFloat(matches[1]);
        const height = parseFloat(matches[2]);
        if (!isNaN(width) && !isNaN(height)) return { str: areaString, sqIn: width * height };
    }
    matches = areaString.match(/(\d*\.?\d+)\s*["”']?\s*(?:Diameter|Dia)/i);
    if (matches && matches[1]) {
        const diameter = parseFloat(matches[1]);
        if (!isNaN(diameter)) return { str: areaString, sqIn: Math.PI * Math.pow(diameter / 2, 2) };
    }
    matches = areaString.match(/(\d*\.?\d+)\s*["”']?\s*x\s*(\d*\.?\d+)\s*["”']?/);
     if (matches && matches[1] && matches[2]) {
        const width = parseFloat(matches[1]);
        const height = parseFloat(matches[2]);
        if (!isNaN(width) && !isNaN(height)) return { str: areaString, sqIn: width * height };
    }
    return { str: areaString };
};

const getCategoryPathsForProduct = (product: any): string[] => {
    const paths = new Set<string>();
    const title = product.Title.toLowerCase();
    // FIX: Ensure `product.searchableText` is a string before calling string methods on it.
    const searchable = String(product.searchableText || ''); // already lowercase
    const tags = product.tags || [];

    const has = (keywords) => keywords.some(kw => searchable.includes(kw));
    const hasTag = (tag) => tags.includes(tag);

    let isWriting = false, isDrinkware = false, isBag = false, isStationery = false, isTech = false;
    
    if (has(['pen', 'pencil', 'writing', 'highlighter'])) isWriting = true;
    else if (has(['bottle', 'tumbler', 'mug', 'cup', 'glassware', 'drinkware'])) isDrinkware = true;
    else if (has(['bag', 'tote', 'backpack', 'cooler', 'shopper'])) isBag = true;
    else if (has(['notebook', 'journal', 'stationery', 'padfolio', 'calendar', 'planner', 'notepad', 'sticky note'])) isStationery = true;
    else if (has(['tech', 'office', 'charger', 'cable', 'speaker', 'mouse'])) isTech = true;


    // --- Top Level Standalone Categories ---
    if (has(['keychain'])) paths.add('Keychains');
    if (has(['flashlight'])) paths.add('Flashlights');
    if (has(['bottle opener'])) paths.add('Bottle Openers');


    // --- Writing Instruments ---
    if (isWriting) {
        // Popular Styles
        if (has(['metal', 'aluminum', 'steel'])) paths.add('Writing Instruments>Popular Styles>Metal Pens');
        if (has(['plastic'])) paths.add('Writing Instruments>Popular Styles>Plastic Pens');
        if (has(['gel'])) paths.add('Writing Instruments>Popular Styles>Gel Pens');
        if (has(['pencil'])) {
            paths.add('Writing Instruments>Popular Styles>Pencils');
            if (has(['golf'])) paths.add('Writing Instruments>Popular Styles>Pencils>Golf Pencils');
            if (has(['mechanical'])) paths.add('Writing Instruments>Popular Styles>Pencils>Mechanical Pencils');
            if (has(['carpenter'])) paths.add('Writing Instruments>Popular Styles>Pencils>Carpenter Pencils');
        }
        // Fantastic Features
        if (has(['soft touch', 'rubberized'])) paths.add('Writing Instruments>Fantastic Features>Popular Finishes>Soft Touch / Rubberized');
        if (has(['monochrome'])) paths.add('Writing Instruments>Fantastic Features>Popular Finishes>Monochrome');
        if (has(['rose gold', 'mineral'])) paths.add('Writing Instruments>Fantastic Features>Popular Finishes>Rose Gold & Mineral');
        if (has(['eversmooth'])) paths.add('Writing Instruments>Fantastic Features>Ink Options>EverSmooth Ink Pens');
        if (searchable.includes('blue ink')) paths.add('Writing Instruments>Fantastic Features>Ink Options>Blue Ink Pens');
        if (has(['multi-ink'])) paths.add('Writing Instruments>Fantastic Features>Ink Options>Multi-Ink');
        if (has(['gel'])) paths.add('Writing Instruments>Fantastic Features>Ink Options>Gel Pens');
        if (has(['refill'])) paths.add('Writing Instruments>Fantastic Features>Ink Options>Ink Refill Packs');
        if (hasTag('anti-fraud-ink')) paths.add('Writing Instruments>Fantastic Features>Ink Options>Anti-Fraud Ink Pens');
        if (hasTag('light-up')) paths.add('Writing Instruments>Fantastic Features>Multi Purpose>Light-Up Pens');
        if (hasTag('stylus')) paths.add('Writing Instruments>Fantastic Features>Multi Purpose>Pens w/ Stylus');
        if (has(['highlighter'])) paths.add('Writing Instruments>Fantastic Features>Multi Purpose>Pens w/ Highlighters');
        if (hasTag('fidget-pen')) paths.add('Writing Instruments>Fantastic Features>Multi Purpose>Fidget Pens');
        
        // Top Collections (Nested)
        if (has(['reborn'])) paths.add('Writing Instruments>Top Collections>Metal Collections>Reborn');
        if (has(['ellipse'])) paths.add('Writing Instruments>Top Collections>Metal Collections>Ellipse');
        if (has(['bowie'])) paths.add('Writing Instruments>Top Collections>Metal Collections>Bowie');
        if (has(['phoenix'])) paths.add('Writing Instruments>Top Collections>Metal Collections>Phoenix');
        if (has(['tres-chic'])) paths.add('Writing Instruments>Top Collections>Metal Collections>Tres-Chic');
        if (has(['crosby'])) paths.add('Writing Instruments>Top Collections>Metal Collections>Crosby');
        if (has(['la jolla'])) paths.add('Writing Instruments>Top Collections>Plastic Collections>La Jolla');
        if (has(['islander'])) paths.add('Writing Instruments>Top Collections>Plastic Collections>Islander Gel');
        if (has(['solana'])) paths.add('Writing Instruments>Top Collections>Plastic Collections>Solana');
        if (has(['avalon'])) paths.add('Writing Instruments>Top Collections>Plastic Collections>Avalon');
        if (has(['sophisticate'])) paths.add('Writing Instruments>Top Collections>Plastic Collections>Sophisticate');
        if (has(['stratus'])) paths.add('Writing Instruments>Top Collections>Plastic Collections>Stratus');
        if (has(['smoothy'])) paths.add('Writing Instruments>Top Collections>Plastic Collections>Smoothy');
        if (has(['colorama'])) paths.add('Writing Instruments>Top Collections>Simplicolor 360 Collections>Colorama');
        if (has(['vision'])) paths.add('Writing Instruments>Top Collections>Simplicolor 360 Collections>Vision');
        if (has(['elite'])) paths.add('Writing Instruments>Top Collections>Simplicolor 360 Collections>Elite');
        if (has(['stylex'])) paths.add('Writing Instruments>Top Collections>Simplicolor 360 Collections>Stylex');

        // Materials & Origin
        if(has(['recycled plastic'])) paths.add('Writing Instruments>Materials Made Better>Recycled Plastic');
        if(has(['recycled aluminum'])) paths.add('Writing Instruments>Materials Made Better>Recycled Aluminum');
        if(has(['bamboo'])) paths.add('Writing Instruments>Materials Made Better>Natural Bamboo');
        if(hasTag('made-in-usa')) paths.add('Writing Instruments>Country of Origin>USA Pens');
    }

    // --- Drinkware ---
    if (isDrinkware) {
        if (has(['bottle'])) {
            paths.add('Drinkware>Water Bottles');
            if (title.includes('ocean bottle')) paths.add('Drinkware>Water Bottles>Ocean Bottle');
            if (has(['vacuum insulated'])) paths.add('Drinkware>Water Bottles>Vacuum Insulated Bottles');
            if (has(['copper insulated'])) paths.add('Drinkware>Water Bottles>Copper Insulated Bottles');
            if (has(['single wall metal'])) paths.add('Drinkware>Water Bottles>Single Wall Metal Bottles');
            if (has(['glass'])) paths.add('Drinkware>Water Bottles>Glass Bottles');
            if (has(['premium plastic'])) paths.add('Drinkware>Water Bottles>Premium Plastic Bottles');
            if (has(['sports bottle'])) paths.add('Drinkware>Water Bottles>Sports Bottles');
        }
        if (has(['tumbler'])) {
            paths.add('Drinkware>Tumblers');
            if (has(['ceramic tumbler'])) paths.add('Drinkware>Tumblers>Ceramic Tumblers');
            if (has(['copper insulated'])) paths.add('Drinkware>Tumblers>Copper Insulated Tumblers');
            if (has(['vacuum insulated'])) paths.add('Drinkware>Tumblers>Vacuum Insulated Tumblers');
            if (has(['double wall'])) paths.add('Drinkware>Tumblers>Double Wall Tumblers');
            if (has(['straw'])) paths.add('Drinkware>Tumblers>Tumblers with Straws');
        }
        if (has(['mug', 'cup', 'glassware'])) {
            paths.add('Drinkware>Mugs, Cups & Glassware');
            if (has(['ceramic mug'])) paths.add('Drinkware>Mugs, Cups & Glassware>Ceramic Mugs');
            if (has(['stainless', 'aluminum'])) paths.add('Drinkware>Mugs, Cups & Glassware>Stainless/Aluminum Mugs');
            if (has(['plastic cup', 'stadium cup'])) paths.add('Drinkware>Mugs, Cups & Glassware>Plastic/Stadium Cups');
            if (has(['glassware'])) {
                paths.add('Drinkware>Mugs, Cups & Glassware>Glassware');
                if (has(['beer mug', 'pub glass'])) paths.add('Drinkware>Mugs, Cups & Glassware>Glassware>Beer Mugs');
                if (has(['wine glass'])) paths.add('Drinkware>Mugs, Cups & Glassware>Glassware>Wine Glasses');
                if (has(['shot glass'])) paths.add('Drinkware>Mugs, Cups & Glassware>Glassware>Shot Glasses');
                if (has(['whiskey glass'])) paths.add('Drinkware>Mugs, Cups & Glassware>Glassware>Whiskey Glasses');
                if (has(['mason jar'])) paths.add('Drinkware>Mugs, Cups & Glassware>Glassware>Mason Jars');
                if (has(['champagne glass'])) paths.add('Drinkware>Mugs, Cups & Glassware>Glassware>Champagne Glasses');
            }
        }
        // New: Browse by Size
        const sizeBucket = drinkwareSizeOf(product.product_details);
        if(sizeBucket) {
            paths.add(`Drinkware>Browse by Size>${sizeBucket}`);
        }
    }
    
    // --- Bags ---
    if (isBag) {
        if (has(['tote', 'shopper'])) {
            paths.add('Bags>Totes & Shoppers');
            if (has(['non-woven'])) paths.add('Bags>Totes & Shoppers>Non-Woven Totes');
            if (has(['woven'])) paths.add('Bags>Totes & Shoppers>Woven Totes');
            if (has(['shopping'])) paths.add('Bags>Totes & Shoppers>Shopping Totes');
            if (has(['cotton', 'canvas'])) paths.add('Bags>Totes & Shoppers>Cotton/Canvas Totes');
            if (has(['jute'])) paths.add('Bags>Totes & Shoppers>Jute Totes');
            if (has(['kraft'])) paths.add('Bags>Totes & Shoppers>Kraft Gift Bags');
            if (has(['wine'])) paths.add('Bags>Totes & Shoppers>Wine Totes');
        }
        if (has(['backpack', 'travel'])) {
            paths.add('Bags>Backpacks & Travel Bags');
            if (has(['premium', 'travel'])) paths.add('Bags>Backpacks & Travel Bags>Premium Travel Bags');
            if (has(['backpack'])) {
                paths.add('Bags>Backpacks & Travel Bags>Backpacks');
                if (has(['sports'])) paths.add('Bags>Backpacks & Travel Bags>Sports Backpacks');
                if (has(['school'])) paths.add('Bags>Backpacks & Travel Bags>School Backpacks');
                if (has(['cooler'])) paths.add('Bags>Backpacks & Travel Bags>Cooler Backpacks');
                if (has(['business'])) paths.add('Bags>Backpacks & Travel Bags>Business Backpacks');
            }
        }
        if (has(['cross body', 'sling', 'waist'])) {
            paths.add('Bags>Cross Body Bags');
            if (has(['sling'])) paths.add('Bags>Cross Body Bags>Sling Bags');
            if (has(['waist'])) paths.add('Bags>Cross Body Bags>Waist Bags');
        }
        if (has(['drawstring'])) paths.add('Bags>Drawstring Backpacks');
        if (has(['trunk organizer'])) paths.add('Bags>Trunk Organizers');
        if (has(['cooler', 'lunch'])) {
            paths.add('Bags>Coolers & Lunch Totes');
            if (has(['cooler', 'insulated'])) paths.add('Bags>Coolers & Lunch Totes>Coolers/Insulated Totes');
            if (has(['lunch'])) paths.add('Bags>Coolers & Lunch Totes>Lunch Totes');
        }
    }
    
    // --- Stationery & More ---
    if (isStationery) {
        paths.add('Stationery & More>Stationery>All Stationery');
        if (has(['portfolio'])) paths.add('Stationery & More>Stationery>Portfolios');
        if (has(['notepad'])) paths.add('Stationery & More>Stationery>Notepads');
        if (has(['sticky note'])) paths.add('Stationery & More>Stationery>Sticky Notes');
        if (has(['calendar', 'planner'])) paths.add('Stationery & More>Stationery>Calendars & Planners');
        if (has(['journal'])) {
            paths.add('Stationery & More>Stationery>Journals');
            if (has(['spiral'])) paths.add('Stationery & More>Stationery>Journals>Spiral Journals');
            if (has(['bound'])) paths.add('Stationery & More>Stationery>Journals>Bound Journals');
            if (has(['pen loop'])) paths.add('Stationery & More>Stationery>Journals>Journals w/ Pen Loops');
            if (has(['pocket'])) paths.add('Stationery & More>Stationery>Journals>Journals w/ Pockets');
            if (has(['journal set'])) paths.add('Stationery & More>Stationery>Journals>Journal Sets w/ Pens');
        }
        if (has(['notebook'])) {
            paths.add('Stationery & More>Stationery>Notebooks');
            if (has(['hard cover'])) paths.add('Stationery & More>Stationery>Notebooks>Hard Cover Notebooks');
            if (has(['soft cover'])) paths.add('Stationery & More>Stationery>Notebooks>Soft Cover Notebooks');
            if (has(['a4'])) paths.add('Stationery & More>Stationery>Notebooks>A4 Notebooks');
            if (has(['a5'])) paths.add('Stationery & More>Stationery>Notebooks>A5 Notebooks');
        }
    }
    
    // Best of Collections
    if (hasTag('best-seller')) {
        if (isWriting && has(['metal'])) paths.add('Best of Collections>Top 10 Metal Pens');
        if (isWriting && has(['plastic'])) paths.add('Best of Collections>Top 10 Plastic Pens');
        if (isDrinkware) paths.add('Best of Collections>Top 10 Drinkware');
        if (isBag) paths.add('Best of Collections>Top 10 Bags');
    }
    
    return Array.from(paths);
};


const processProducts = (products) => {
    const total = products.length;
    self.postMessage({ type: 'status', message: `Normalizing ${total} products...` });

    const attributeKeywords = { category: new Set(), material: new Set(), color: new Set(), imprintMethod: new Set(), tag: new Set() };
    const ecoKeywords = ['recycled', 'rpet', 'bamboo', 'fsc', 'wheat', 'eco-conscious', 'biodegradable', 'cork', 'eco', 'sustainable', 'jute'];
    
    const processedProducts = products.map((p) => {
        const materials = extractAndClean(p.details?.Material);
        const colors = p.colorVariants?.length > 0 ? p.colorVariants.map(c => capitalize(c.name)) : extractAndClean(p.details?.Color, false).map(c => capitalize(c));
        const imprintMethods = extractAndClean(p.details?.['Imprint Method']);
        
        const allText = [ p.title, p.description_short, p.description_full, p.category, ...Object.values(p.details || {}), ...colors ].join(' ').toLowerCase();
        
        const tags = [];
        if (ecoKeywords.some(keyword => allText.includes(keyword))) tags.push('eco-friendly');
        if (p.description_short?.toLowerCase().includes('executive')) tags.push('executive');
        if (p.description_short?.toLowerCase().includes('luxury')) tags.push('luxury');
        if (p.details?.['Made in USA'] === 'Yes' || p.details?.['Country of Origin']?.toLowerCase().includes('usa')) tags.push('made-in-usa');
        if (allText.includes('stylus')) tags.push('stylus');
        if (allText.includes('gel')) tags.push('gel-ink');
        if (imprintMethods.some(m => m.includes('full color'))) tags.push('full-color-imprint');
        if (imprintMethods.some(m => m.includes('laser'))) tags.push('laser-engravable');
        if (p.title?.toLowerCase().includes('new')) tags.push('new-arrival');
        if (allText.includes('best seller') || allText.includes('bestseller')) tags.push('best-seller');
        if (allText.includes('anti-fraud')) tags.push('anti-fraud-ink');
        if (allText.includes('light-up')) tags.push('light-up');
        if (allText.includes('fidget')) tags.push('fidget-pen');

        const imprintArea = parseImprintArea(p.details);

        const processed = {
            SKU: p.sku,
            Title: p.title,
            Image: p.images?.[0],
            URL: p.url,
            ShortDescription: p.description_short,
            searchableText: allText,
            categories: [], // This will be populated by category paths later
            materials,
            colors,
            imprintMethods,
            tags: [...new Set(tags)],
            imprintAreaString: imprintArea.str,
            imprintAreaSqIn: imprintArea.sqIn,
            baseSku: p.sku?.split('-')[0] || '',
            color_image_map: p.colorVariants?.reduce((acc, curr) => {
                if (curr.name && curr.imageUrl) acc[curr.name] = curr.imageUrl;
                return acc;
            }, {}),
            product_details: p.details,
            pricing: p.pricing || [],
            categoryPath: '' // Initialize
        };
        
        const categoryPaths: string[] = getCategoryPathsForProduct(processed);
        processed.categoryPath = categoryPaths.join(';');
        
        // This is a temporary way to get single-word categories for other parts of the app
        const singleWordCategories = new Set<string>();
        categoryPaths.forEach((path: string) => {
            const parts = path.split('>');
            if(parts.length > 1) {
                const mainCat = parts[0].toLowerCase();
                if(mainCat.includes('writing')) singleWordCategories.add('pen');
                else if(mainCat.includes('drinkware')) singleWordCategories.add('drinkware');
                else if(mainCat.includes('bag')) singleWordCategories.add('bag');
            }
        });
        processed.categories = Array.from(singleWordCategories);

        categoryPaths.forEach(path => attributeKeywords.category.add(`Category>${path}`));
        materials.forEach(v => attributeKeywords.material.add(capitalize(v)));
        colors.forEach(v => attributeKeywords.color.add(v));
        imprintMethods.forEach(v => attributeKeywords.imprintMethod.add(v));
        processed.tags.forEach(v => attributeKeywords.tag.add(capitalize(v)));
        return processed;
    });

    self.postMessage({ type: 'status', message: 'Building filter tree...' });
    const filterTree = buildFilterTree(processedProducts, attributeKeywords);

    self.postMessage({ type: 'status', message: 'Creating search indexes...' });
    const productIndex = buildInvertedIndex(processedProducts);
    
    self.postMessage({ type: 'status', message: 'Finalizing data...' });

    return { products: processedProducts, attributeKeywords, productIndex, filterTree };
};

const buildInvertedIndex = (products) => {
    const productIndex = new Map();
    const stopWords = new Set(['a', 'an', 'the', 'is', 'are', 'in', 'on', 'for', 'with', 'of', 'and', 'or', 'to', 'mm', 'oz', 'w', 'h']);
    products.forEach((product, index) => {
        // FIX: Add a guard to ensure `product.searchableText` is a string before calling .split() on it.
        // The `|| ''` guard is insufficient for truthy non-string values (e.g., numbers), which would cause .split() to fail.
        const searchableText = product?.searchableText;
        if (typeof searchableText === 'string') {
            const tokens = new Set(searchableText.split(/[\s,.-]+/).filter(term => term.length > 2 && !stopWords.has(term)).map(term => singularize(term)));
            tokens.forEach(token => {
                if (!productIndex.has(token)) productIndex.set(token, []);
                productIndex.get(token).push(index);
            });
        }
    });
    return productIndex;
};

const buildFilterTree = (products, attributeKeywords) => {
    const createNode = (label, path) => ({ label, path, children: {}, count: 0, exampleSkus: [] });
    const tree = {};

    const findNode = (path, create = false) => {
        const parts = path.split('>');
        let rootKey = parts[0];
        if (!tree[rootKey] && create) tree[rootKey] = createNode(rootKey, rootKey);
        if (!tree[rootKey]) return null;

        let currentNode = tree[rootKey];
        for (let i = 1; i < parts.length; i++) {
            const part = parts[i];
            if (!currentNode.children[part] && create) {
                 currentNode.children[part] = createNode(part, parts.slice(0, i + 1).join('>'));
            }
            if (!currentNode.children[part]) return null;
            currentNode = currentNode.children[part];
        }
        return currentNode;
    };
    
    // --- 1. Build Tree Structure ---
    attributeKeywords.category.forEach(pathString => findNode(pathString, true));
    attributeKeywords.material.forEach(mat => findNode(`Material>${materialFamilyOf(mat)}>${mat}`, true));
    
    // Pre-build the full color tree structure from the static definition
    Object.entries(colorFamilies).forEach(([family, colors]) => {
        findNode(`Color Family>${family}`, true); // Ensure family node exists
        colors.forEach(color => {
            findNode(`Color Family>${family}>${color}`, true);
        });
    });

    attributeKeywords.tag.forEach(tag => findNode(`Tags>${tag}`, true));
    ['Small', 'Medium', 'Large', 'Unknown'].forEach(bucket => findNode(`Imprint Size>${bucket}`, true));

    // --- 2. Populate Counts & Examples ---
    products.forEach(p => {
        const paths = new Set<string>();
        (p.categoryPath || '').split(';').filter(Boolean).forEach(path => paths.add(`Category>${path}`));
        p.materials.forEach(mat => paths.add(`Material>${materialFamilyOf(mat)}>${capitalize(mat)}`));
        p.colors.forEach(color => {
            const family = colorFamilyOf(color);
            // We use the capitalized color name from the product data which might differ slightly from the canonical name in colorFamilies
            if(family) {
                paths.add(`Color Family>${family}>${color}`);
            }
        });
        p.tags.forEach(tag => paths.add(`Tags>${capitalize(tag)}`));
        paths.add(`Imprint Size>${imprintBucketOf(p.imprintAreaSqIn)}`);

        // Add Drinkware size path if not already present
        const sizeBucket = drinkwareSizeOf(p.product_details);
        if (sizeBucket) {
             const sizePath = `Category>Drinkware>Browse by Size>${sizeBucket}`;
             findNode(sizePath, true);
             paths.add(sizePath);
        }

        const addedToNode = new Set();
        paths.forEach(path => {
            let currentPath = '';
            const parts = path.split('>');
            for (let i = 0; i < parts.length; i++) {
                currentPath += (i > 0 ? '>' : '') + parts[i];
                if (addedToNode.has(currentPath)) continue;

                const node = findNode(currentPath);
                if (node) {
                    node.count++;
                    if (node.exampleSkus.length < 6 && !node.exampleSkus.includes(p.SKU)) {
                        node.exampleSkus.push(p.SKU);
                    }
                    addedToNode.add(currentPath);
                }
            }
        });
    });

    // --- 3. Format for UI Component ---
    const finalTree = {};
    Object.keys(tree).forEach(key => {
        finalTree[key] = tree[key].children;
    });

    return finalTree;
};


self.onmessage = (e) => {
    const { type, products } = e.data;
    if (type === 'process-products') {
        try {
            const processedData = processProducts(products);
            self.postMessage({ type: 'processed-data', data: processedData });
        } catch (error) {
            self.postMessage({ type: 'error', error: error instanceof Error ? error.message : 'An unknown error occurred in the worker.' });
        }
    }
};