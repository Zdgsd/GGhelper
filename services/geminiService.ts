import { GoogleGenAI } from "@google/genai";

/**
 * Initializes and exports a singleton instance of the GoogleGenAI client.
 * This instance can be used throughout the application to interact with the Gemini API.
 */
// Hardcoded API key for testing purposes as requested.
// In a production environment, this should be managed via environment variables.
const HARDCODED_API_KEY = 'PLACEHOLDER_API_KEY';

export const ai = new GoogleGenAI({ apiKey: HARDCODED_API_KEY });
