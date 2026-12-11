import { env } from "@/config/env";
import type { ApiResponse } from "@/types/api";

import { ApiError } from "./api-error";

interface RequestOptions {
  signal?: AbortSignal;
}

/** Returns the data, or throws the API's error. */
function unwrap<T>(body: ApiResponse<T>, status: number): T {
  if (body.success) return body.data;
  const { code, message, fields } = body.error;
  if (code === "UNAUTHENTICATED" && window.location.pathname !== "/login") {
    // A full page load also discards everything the previous user could see.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }
  throw new ApiError(message, code, status, fields);
}

function networkError(): ApiError {
  return new ApiError("Unable to reach the server", "NETWORK_ERROR");
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    // "include" sends the session cookie to the API, which is on another origin.
    response = await fetch(`${env.apiUrl}${path}`, { ...init, credentials: "include" });
  } catch (error) {
    // Let callers tell a cancelled request apart from a failed one.
    if (init.signal?.aborted) throw error;
    throw networkError();
  }
  if (response.status === 204) return undefined as T;

  let body: ApiResponse<T>;
  try {
    body = (await response.json()) as ApiResponse<T>;
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new ApiError("Received an invalid response", "INVALID_RESPONSE", response.status);
  }
  return unwrap(body, response.status);
}

function send<T>(method: string, path: string, data: unknown): Promise<T> {
  return request<T>(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data ?? {}),
  });
}

/** Uses XMLHttpRequest because fetch cannot report upload progress. */
function upload<T>(
  path: string,
  field: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append(field, file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${env.apiUrl}${path}`);
    xhr.withCredentials = true;
    xhr.responseType = "json";
    xhr.upload.onprogress = ({ loaded, total }) =>
      onProgress?.(Math.round((loaded / total) * 100));
    xhr.onerror = () => reject(networkError());
    xhr.onload = () => {
      const body = xhr.response as ApiResponse<T> | null;
      try {
        if (!body) throw new ApiError("Received an invalid response", "INVALID_RESPONSE");
        resolve(unwrap(body, xhr.status));
      } catch (error) {
        reject(error);
      }
    };
    xhr.send(form);
  });
}

/** The only place that sends requests. Services build on this. */
export const apiClient = {
  get: <T>(path: string, options: RequestOptions = {}) =>
    request<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, data?: unknown) => send<T>("POST", path, data),
  patch: <T>(path: string, data: unknown) => send<T>("PATCH", path, data),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  upload,
};
