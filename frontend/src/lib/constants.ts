export const API_BASE_URL = 
  (typeof process !== 'undefined' && process.env && process.env.NEXT_PUBLIC_API_URL) || 
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_PUBLIC_API_URL) || 
  'http://localhost:8000';
