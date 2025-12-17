
// frontend/src/config.ts

// Now TS knows about ImportMetaEnv (from vite/client)
const { VITE_BACKEND_URL } = import.meta.env;

export const BACKEND_URL =
  VITE_BACKEND_URL && VITE_BACKEND_URL.length > 0
    ? VITE_BACKEND_URL
    : 'http://localhost:8000';
