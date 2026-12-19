export const env = {
  apiUrl:
    (import.meta as unknown as { env: Record<string, string> }).env.VITE_API_URL ??
    "http://127.0.0.1:8000",
} as const;
