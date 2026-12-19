import { beforeEach, describe, expect, it } from "vitest";

import {
  cacheResponse,
  canQueue,
  clearOfflineData,
  queueRequest,
  readCached,
  refreshPendingCount,
  scopeOffline,
} from "./offline";

beforeEach(async () => {
  window.localStorage.clear();
  await clearOfflineData();
});

describe("offline data privacy boundaries", () => {
  it("caches normal GET responses but never auth credentials/session paths", async () => {
    await scopeOffline(101);
    await cacheResponse("/attendance", { subjects: [{ code: "UQ26CA653A" }] });
    await expect(readCached("/attendance")).resolves.toMatchObject({
      data: { subjects: [{ code: "UQ26CA653A" }] },
    });

    await cacheResponse("/auth/login", { id: 1, token: "secret" });
    await cacheResponse("/auth/register", { id: 1 });
    await cacheResponse("/auth/logout", { ok: true });
    await cacheResponse("/auth/password/reset", { ok: true });
    await expect(readCached("/auth/login")).resolves.toBeNull();
    await expect(readCached("/auth/register")).resolves.toBeNull();
    await expect(readCached("/auth/logout")).resolves.toBeNull();
    await expect(readCached("/auth/password/reset")).resolves.toBeNull();
  });

  it("clears cached responses and queued requests when a different account signs in", async () => {
    await scopeOffline(101);
    await cacheResponse("/attendance", { owner: 101 });
    await expect(readCached("/attendance")).resolves.toMatchObject({
      data: { owner: 101 },
    });

    // Account isolation: switching owner wipes the previous student's cache.
    await scopeOffline(202);
    await expect(readCached("/attendance")).resolves.toBeNull();
    await cacheResponse("/attendance", { owner: 202 });
    await expect(readCached("/attendance")).resolves.toMatchObject({
      data: { owner: 202 },
    });

    await scopeOffline(101);
    await expect(readCached("/attendance")).resolves.toBeNull();
  });

  it("only queues replay-safe flashcard review POSTs", async () => {
    await scopeOffline(303);
    expect(canQueue("/flashcards/cards/42/review", "POST")).toBe(true);
    expect(canQueue("/flashcards/cards/42/review", "GET")).toBe(false);
    expect(canQueue("/chat/messages/12/report", "POST")).toBe(false);
    expect(canQueue("/admin/users/5/delete", "POST")).toBe(false);
    expect(canQueue("/flashcards/cards/not-a-number/review", "POST")).toBe(false);

    await expect(
      queueRequest("/chat/messages/12/report", "POST", { reason: "spam" }),
    ).resolves.toBe(false);
    await expect(
      queueRequest("/auth/logout", "POST", {}),
    ).resolves.toBe(false);
    await expect(
      queueRequest("/flashcards/cards/42/review", "POST", { rating: 3 }),
    ).resolves.toBe(true);
    await refreshPendingCount();
  });

  it("clears all offline data on demand", async () => {
    await scopeOffline(404);
    await cacheResponse("/results", { isa: [] });
    await expect(readCached("/results")).resolves.toBeTruthy();
    await clearOfflineData();
    await expect(readCached("/results")).resolves.toBeNull();
  });
});