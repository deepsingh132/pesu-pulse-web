import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, api } from "./api";
import { cacheResponse, clearOfflineData, scopeOffline } from "./offline";
import { setLowData } from "./lowData";

function fakeResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : "Error",
    text: async () => (body === undefined ? "" : JSON.stringify(body)),
    json: async () => body,
  } as Response;
}

beforeEach(async () => {
  setLowData(false);
  window.localStorage.clear();
  await clearOfflineData();
});

afterEach(() => {
  vi.unstubAllGlobals();
  setLowData(false);
});

describe("api client", () => {
  it("sends credentialed JSON requests and returns parsed data", async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse({ subjects: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(api.get("/attendance")).resolves.toEqual({ subjects: [] });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/attendance",
      expect.objectContaining({
        credentials: "include",
        headers: expect.objectContaining({ "Content-Type": "application/json" }),
      }),
    );
  });

  it("adds Save-Data when low-data mode is enabled and omits JSON content type for forms", async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    setLowData(true);
    await api.get("/attendance");
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ "Save-Data": "on" });

    const form = new FormData();
    form.append("file", "data");
    await api.postForm("/materials/upload", form);
    const [, init] = fetchMock.mock.calls[1];
    expect(init.method).toBe("POST");
    expect(init.body).toBe(form);
    expect(init.headers).not.toHaveProperty("Content-Type");
  });

  it("maps structured API errors to ApiError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(fakeResponse({ detail: { message: "Role required", code: "forbidden" } }, 403)),
    );
    let caught: unknown;
    try {
      await api.get("/admin/overview");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(403);
    expect((caught as ApiError).message).toBe("Role required");
    expect((caught as ApiError).code).toBe("forbidden");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(fakeResponse({ detail: [{ msg: "Bad field" }] }, 422)),
    );
    await expect(api.get("/attendance")).rejects.toMatchObject({
      status: 422,
      message: "Bad field",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(fakeResponse({ detail: "Not allowed" }, 401)),
    );
    await expect(api.get("/auth/me")).rejects.toMatchObject({
      status: 401,
      message: "Not allowed",
    });
  });

  it("signals Auth to re-check staff MFA when step-up is required", async () => {
    const listener = vi.fn();
    window.addEventListener("pesu:staff-mfa-required", listener);
    try {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          fakeResponse(
            {
              detail: {
                message: "Confirm your authenticator code.",
                code: "mfa_step_up_required",
              },
            },
            403,
          ),
        ),
      );
      await expect(api.get("/admin/overview")).rejects.toMatchObject({
        status: 403,
        code: "mfa_step_up_required",
      });
      expect(listener).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("pesu:staff-mfa-required", listener);
    }
  });

  it("returns undefined for 204 responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(fakeResponse(undefined, 204)));
    await expect(api.del("/chat/messages/1")).resolves.toBeUndefined();
  });

  it("falls back to the last cached GET snapshot when offline", async () => {
    await scopeOffline(77);
    await cacheResponse("/attendance", { subjects: [{ subject_code: "UQ26CA653A" }] });
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(api.get("/attendance")).resolves.toEqual({
      subjects: [{ subject_code: "UQ26CA653A" }],
    });

    let caught: unknown;
    try {
      await api.get("/results");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(0);
    expect((caught as ApiError).message).toContain("offline");
  });

  it("does not queue unsafe mutations when offline", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    let caught: unknown;
    try {
      await api.post("/chat/messages/1/report", { reason: "spam" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(0);
  });
});