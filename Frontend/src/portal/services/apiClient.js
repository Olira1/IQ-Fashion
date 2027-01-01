const configuredBase = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE_URL = configuredBase ? configuredBase.replace(/\/+$/, "") : "";

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);
  const headers = new Headers(options.headers || {});
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const isBinary = (typeof Blob !== "undefined" && options.body instanceof Blob) || options.body instanceof ArrayBuffer;
  if (isBinary && options.body instanceof Blob && options.body.type) headers.set("Content-Type", options.body.type);
  if (options.body !== undefined && !isFormData && !isBinary) headers.set("Content-Type", "application/json");

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      credentials: "include",
      signal: options.signal ?? controller.signal,
      body: options.body === undefined || isFormData || isBinary ? options.body : JSON.stringify(options.body),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      throw new ApiError(
        payload?.error?.message || payload?.message || "The request could not be completed.",
        response.status,
        payload?.error?.code,
      );
    }
    return payload;
  } catch (error) {
    if (error.name === "AbortError") throw new ApiError("The server took too long to respond. Try again.", 0, "REQUEST_TIMEOUT");
    if (error instanceof ApiError) throw error;
    throw new ApiError("Could not connect to the IQ-Fashion server. Check that the backend is running.", 0, "NETWORK_ERROR");
  } finally {
    clearTimeout(timeout);
  }
}
