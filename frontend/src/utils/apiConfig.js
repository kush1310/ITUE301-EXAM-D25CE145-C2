/**
 * API_BASE_URL
 *
 * Resolves the Express backend origin from the Vite environment variable
 * VITE_API_URL with a trailing-slash normalization safeguard. Falls back to
 * localhost:5000 during local development if VITE_API_URL is unset.
 */
const configuredBaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
export const API_BASE_URL = configuredBaseUrl.replace(/\/+$/, '');
export const API_V1_URL = `${API_BASE_URL}/api/v1`;
