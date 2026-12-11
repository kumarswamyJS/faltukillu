import dotenv from 'dotenv';

dotenv.config();

const primaryGeminiModel = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
const defaultFallbacks = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
];
const rawFallbacks = process.env.GEMINI_FALLBACK_MODELS
  ? process.env.GEMINI_FALLBACK_MODELS.split(',')
      .map((m) => m.trim())
      .filter(Boolean)
  : defaultFallbacks;
const geminiModels = Array.from(new Set([primaryGeminiModel, ...rawFallbacks]));

export const env = {
  PORT: Number(process.env.PORT) || 5000,
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  GEMINI_MODEL: primaryGeminiModel,
  GEMINI_FALLBACK_MODELS: geminiModels,
  SUPABASE_URL: process.env.SUPABASE_URL || '',
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY || '',
  JWT_SECRET: process.env.JWT_SECRET || '',
  OFFICIAL_ID: process.env.OFFICIAL_ID || 'faltuskiller',
  OFFICIAL_PASSWORD: process.env.OFFICIAL_PASSWORD || "faltus's ka killer",
};
