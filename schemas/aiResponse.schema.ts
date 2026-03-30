import { Type } from "@google/genai";

// Schema for a single product item in the AI response
const aiResponseItemSchema = {
    type: Type.OBJECT,
    properties: {
        sku: { type: Type.STRING, description: "The unique Stock Keeping Unit (SKU) of the product." },
        summary: { type: Type.STRING, description: "A concise, compelling summary of why this product is a good fit for the user's request." },
        focusAttribute: { type: Type.STRING, description: "Optional. The specific product attribute that was the primary reason for its selection (e.g., 'Imprint Area', 'Material')." },
        focusValue: {
            // Can be string, number, or boolean. Simplify to string for schema.
            type: Type.STRING,
            description: "Optional. The value of the focusAttribute (e.g., '5\" W x 3\" H', 'Bamboo')."
        },
        keySpecifications: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    name: { type: Type.STRING, description: "The name of the specification (e.g., 'Color', 'Material')." },
                    // Simplify to string for schema consistency.
                    value: { type: Type.STRING, description: "The value of the specification (e.g., 'Blue', 'Recycled Plastic')." }
                },
                required: ['name', 'value']
            },
            description: "A list of 2-3 key product specifications that are relevant to the query."
        },
        notes: { type: Type.STRING, description: "Optional. Any additional context, creative ideas, or disclaimers related to this specific product." }
    },
    required: ['sku', 'summary']
};

// Schema for a section within a virtual board
const aiVirtualBoardSectionSchema = {
    type: Type.OBJECT,
    properties: {
        title: { type: Type.STRING, description: "A creative, thematic title for this section of the board (e.g., 'Executive Tech Gifts', 'Eco-Friendly Welcome Kit')." },
        skus: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "A list of product SKUs that belong in this section."
        },
        mapping: { type: Type.STRING, description: "A brief explanation of why these specific products were chosen for this thematic section." }
    },
    required: ['title', 'skus', 'mapping']
};

// Schema for the complete virtual board
const aiVirtualBoardSchema = {
    type: Type.OBJECT,
    properties: {
        title: { type: Type.STRING, description: "An overall title for the virtual board concept." },
        creativeRationale: { type: Type.STRING, description: "A paragraph explaining the overall concept, theme, and creative strategy behind the board." },
        sections: {
            type: Type.ARRAY,
            items: aiVirtualBoardSectionSchema,
            description: "The different thematic sections that make up the board."
        }
    },
    required: ['title', 'creativeRationale', 'sections']
};

// Main schema for the AI's response object
export const aiResponseSchema = {
    type: Type.OBJECT,
    properties: {
        type: {
            type: Type.STRING,
            enum: ['list', 'single', 'virtualBoard', 'command', 'failure'],
            description: "The type of response being provided."
        },
        items: {
            type: Type.ARRAY,
            items: aiResponseItemSchema,
            description: "Used when type is 'list' or 'single'. Contains the product recommendations."
        },
        virtualBoard: {
            ...aiVirtualBoardSchema,
            description: "Used when type is 'virtualBoard'. Contains the complete virtual board structure."
        },
        command: {
            type: Type.STRING,
            description: "Used when type is 'command'. Specifies a special command to be executed by the client."
        },
        meta: {
            type: Type.OBJECT,
            properties: {
                message: { type: Type.STRING, description: "A message for the user, especially for 'failure' or 'command' types." }
            },
            required: ['message']
        },
    },
    required: ['type']
};
