/**
 * FinCrew AI — Frontend Environment Configuration
 * Reads Vite environment variables from the project root `.env` file
 * with safe localhost defaults so the app always boots cleanly.
 */

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export const ENV = {
  API_BASE_URL: rawBaseUrl.replace(/\/+$/, ''),
  DEFAULT_TICKER: (import.meta.env.VITE_DEFAULT_TICKER || 'NIFTY').toUpperCase().trim(),
  GEMINI_API_KEY: (import.meta.env.VITE_GEMINI_API_KEY || '').trim(),
};
