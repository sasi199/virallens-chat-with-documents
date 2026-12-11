/** Public configuration. NEXT_PUBLIC_ values are inlined into the browser bundle. */
export const env = {
  apiUrl: (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api").replace(/\/+$/, ""),
} as const;
