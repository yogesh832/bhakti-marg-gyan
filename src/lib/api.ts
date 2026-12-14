// Production routes /api through the same origin on either hosting platform.
// Local development still talks directly to the local Express server.
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL?.trim() ||
  (import.meta.env.DEV ? "http://localhost:5001" : "")
).replace(/\/+$/, "");
