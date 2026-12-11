import dotenv from 'dotenv';

dotenv.config();

export const env = {
  PORT: Number(process.env.PORT) || 5000,
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  SUPABASE_URL: process.env.SUPABASE_URL || '',
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY || '',
  JWT_SECRET: process.env.JWT_SECRET || '',
  OFFICIAL_ID: process.env.OFFICIAL_ID || 'faltuskiller',
  OFFICIAL_PASSWORD: process.env.OFFICIAL_PASSWORD || "faltus's ka killer",
};
