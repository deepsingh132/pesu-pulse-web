import { isLowData } from "./lowData";
import {
  cacheResponse,
  markFresh,
  markOffline,
  queueRequest,
  readCached,
  scopeOffline,
} from "./offline";

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = "ApiError";
  }
}

function parseBody<T>(text: string): T {
  return (text ? JSON.parse(text) : undefined) as T;
}

async function readError(response: Response): Promise<ApiError> {
  let message = response.statusText || "Request failed";
  let code: string | undefined;
  try {
    const body = await response.json();
    const detail = body?.detail;
    if (typeof detail === "string") {
      message = detail;
    } else if (Array.isArray(detail)) {
      message = detail[0]?.msg ?? message;
    } else if (detail && typeof detail === "object") {
      message = detail.message ?? message;
      code = detail.code;
    }
  } catch {
    /* keep status text */
  }
  return new ApiError(response.status, message, code);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const isGet = method === "GET";

  const isForm = init.body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      credentials: "include",
      ...init,
      headers: {
        ...(isForm ? {} : { "Content-Type": "application/json" }),
        ...(isLowData() ? { "Save-Data": "on" } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch {
    // A genuine transport failure: use the last good response, or queue the
    // one mutation type that is safe to replay (SM-2 card reviews).
    if (isGet) {
      const cached = await readCached<T>(path);
      if (cached) {
        markOffline(cached.savedAt);
        return cached.data;
      }
      markOffline(null);
      throw new ApiError(
        0,
        "You’re offline and this page has not been saved on this device yet.",
      );
    }
    const payload =
      typeof init.body === "string" && init.body
        ? (JSON.parse(init.body) as unknown)
        : undefined;
    if (!isForm && (await queueRequest(path, method, payload))) {
      markOffline(null);
      return undefined as T;
    }
    markOffline(null);
    throw new ApiError(
      0,
      "You’re offline. This action will work again when you reconnect.",
    );
  }

  if (!response.ok) {
    // Portal 502/503 and a sleeping backend should still show the last
    // snapshot instead of an empty screen.
    if (isGet && response.status >= 500) {
      const cached = await readCached<T>(path);
      if (cached) {
        markOffline(cached.savedAt);
        return cached.data;
      }
    }
    const error = await readError(response);
    if (
      error.status === 403 &&
      (error.code === "mfa_step_up_required" ||
        error.code === "mfa_enrollment_required")
    ) {
      window.dispatchEvent(new Event("pesu:staff-mfa-required"));
    }
    throw error;
  }

  markFresh();
  if (response.status === 204) return undefined as T;
  const data = parseBody<T>(await response.text());

  const authPayload =
    data && typeof data === "object" && "id" in (data as Record<string, unknown>)
      ? (data as unknown as { id: number })
      : null;
  if (isGet) {
    if (path === "/auth/me" && authPayload?.id) {
      await scopeOffline(authPayload.id);
    }
    await cacheResponse(path, data);
  } else if (
    authPayload?.id &&
    (path === "/auth/login" ||
      path === "/auth/register" ||
      path === "/auth/passkeys/login/verify")
  ) {
    await scopeOffline(authPayload.id);
    await cacheResponse("/auth/me", data);
  }

  return data;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  postForm: <T>(path: string, body: FormData) =>
    request<T>(path, { method: "POST", body }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body ?? {}) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PUT", body: JSON.stringify(body ?? {}) }),
  del: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "DELETE",
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
};
