import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ChatGif, ChatGifButton, isDirectGifUrl } from "./ChatGif";
import { api } from "../lib/api";

describe("isDirectGifUrl", () => {
  it("accepts only direct https GIF URLs", () => {
    expect(isDirectGifUrl("https://media.giphy.com/media/abc/giphy.gif")).toBe(true);
    expect(isDirectGifUrl("https://media.tenor.com/abc.GIF?token=1")).toBe(true);
    expect(isDirectGifUrl("http://media.giphy.com/media/abc/giphy.gif")).toBe(false);
    expect(isDirectGifUrl("javascript:alert(1)//.gif")).toBe(false);
    expect(isDirectGifUrl("data:image/gif;base64,AAAA")).toBe(false);
    expect(isDirectGifUrl("https://example.com/file.gif.exe")).toBe(false);
    expect(isDirectGifUrl("https://example.com/file.png")).toBe(false);
    expect(isDirectGifUrl("not a url")).toBe(false);
  });
});

describe("ChatGif", () => {
  it("loads external GIFs without sending a referrer and safely falls back", () => {
    render(<ChatGif url="https://media.giphy.com/media/abc/giphy.gif" />);
    const link = screen.getByRole("link", { name: "Open GIF in a new tab" });
    expect(link).toHaveAttribute("href", "https://media.giphy.com/media/abc/giphy.gif");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(link.getAttribute("rel")).toContain("noreferrer");
    const image = screen.getByRole("img", { name: "GIF" });
    expect(image).toHaveAttribute("referrerpolicy", "no-referrer");
    fireEvent.error(image);
    expect(screen.getByRole("link", { name: /Open GIF/ })).toBeInTheDocument();
  });
});

describe("ChatGifButton", () => {
  it("opens the GIF modal, accepts a direct URL and sends it", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ configured: false });
    const onSend = vi.fn().mockResolvedValue(true);
    render(<ChatGifButton onSend={onSend} />);

    fireEvent.click(screen.getByRole("button", { name: "Send a GIF" }));
    expect(await screen.findByRole("heading", { name: "Send a GIF" })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByText(/GIF search is not configured/)).toBeInTheDocument(),
    );

    const urlInput = screen.getByLabelText(/GIF URL/);
    fireEvent.change(urlInput, { target: { value: "https://media.giphy.com/media/abc/giphy.gif" } });
    const sendButton = screen.getByRole("button", { name: "Send GIF" });
    await waitFor(() => expect(sendButton).not.toBeDisabled());
    fireEvent.click(sendButton);
    await waitFor(() =>
      expect(onSend).toHaveBeenCalledWith("https://media.giphy.com/media/abc/giphy.gif"),
    );
    await waitFor(() =>
      expect(document.querySelector("dialog.pulse-dialog")?.hasAttribute("open")).toBe(false),
    );
  });

  it("rejects non-https links and shows a validation hint", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ configured: false });
    render(<ChatGifButton onSend={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Send a GIF" }));
    await screen.findByRole("heading", { name: "Send a GIF" });
    const urlInput = screen.getByLabelText(/GIF URL/);
    fireEvent.change(urlInput, { target: { value: "http://example.com/a.gif" } });
    expect(screen.getByRole("button", { name: "Send GIF" })).toBeDisabled();
    expect(screen.getByText(/Enter a valid https link/)).toBeInTheDocument();
  });
});