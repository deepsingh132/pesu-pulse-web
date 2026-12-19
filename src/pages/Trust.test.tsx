import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TrustPage } from "./Trust";

const STATUS = {
  package: "pesu-pulse-privacy-core",
  code_version: "0.1.2",
  installed_version: "0.1.2",
  release_tag: "v0.1.2",
  source_commit: "97dafa5be71fe4977c99af5ff9f43d05a83fe519",
  source_repository: "https://github.com/deepsingh132/pesu-pulse-privacy-core",
  release_url: "https://github.com/deepsingh132/pesu-pulse-privacy-core/releases/tag/v0.1.2",
  source_url:
    "https://github.com/deepsingh132/pesu-pulse-privacy-core/tree/97dafa5be71fe4977c99af5ff9f43d05a83fe519",
  docs: {
    data_map: "https://github.com/deepsingh132/pesu-pulse-privacy-core/blob/v0.1.2/docs/DATA_MAP.md",
    whitepaper: "https://github.com/deepsingh132/pesu-pulse-privacy-core/blob/v0.1.2/docs/PRIVACY_WHITEPAPER.md",
    faq: "https://github.com/deepsingh132/pesu-pulse-privacy-core/blob/v0.1.2/docs/FAQ.md",
  },
  credential_keyring_active_key_id: "2026-12",
  credential_cipher: "Fernet (AES-128-CBC + HMAC-SHA256)",
  purpose_binding: true,
};

function renderTrust() {
  return render(
    <MemoryRouter initialEntries={["/trust"]}>
      <TrustPage />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("TrustPage", () => {
  it("renders the privacy claims and a bold, prominent zero-knowledge disclaimer", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => STATUS,
    });
    vi.stubGlobal("fetch", fetchMock);
    renderTrust();

    expect(screen.getByRole("heading", { name: "Know where your PESU data goes." })).toBeInTheDocument();
    const statement = screen.getByText(
      "That is what PESU Pulse cannot promise today. The rest of this section explains why.",
    );
    expect(statement.className).toContain("font-bold");
    expect(statement.className).toContain("text-[14px]");
    expect(statement.className).toContain("lg:text-[16px]");
    expect(screen.getByText("This is not zero-knowledge")).toBeInTheDocument();
    expect(
      screen.getByText(
        "The server must hold your password in memory to sign in for you, and the operator has host access. No admin screen returns credentials, but the operator remains a trust boundary.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "PESU Pulse does not sell student data. The frontend has no third-party advertising or analytics/tracker SDKs; upstream providers follow their own terms.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "A different kind of PESU client",
      ),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/privacy/status",
      { headers: { Accept: "application/json" } },
    );
    expect(await screen.findByText("Live API responded")).toBeInTheDocument();
    expect(screen.getAllByText("pesu-pulse-privacy-core").length).toBeGreaterThan(0);
    expect(screen.getAllByText("v0.1.2").length).toBeGreaterThan(0);
  });

  it("shows a clear fallback state when the live privacy status cannot be read", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    renderTrust();
    expect(await screen.findByText("Live check unavailable")).toBeInTheDocument();
    expect(screen.getByText(/Showing documented v0\.1\.2 values/)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Know where your PESU data goes." }),
    ).toBeInTheDocument();
  });
});