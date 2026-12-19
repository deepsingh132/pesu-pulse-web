import { createRef } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FormattedChatInput } from "./FormattedChatInput";

class MockResizeObserver {
  static instances: MockResizeObserver[] = [];
  callback: ResizeObserverCallback;
  targets: Element[] = [];

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    MockResizeObserver.instances.push(this);
  }

  observe(target: Element) {
    this.targets.push(target);
  }

  unobserve(target: Element) {
    this.targets = this.targets.filter((item) => item !== target);
  }

  disconnect() {
    this.targets = [];
  }

  trigger(target: Element, width: number) {
    this.callback(
      [
        {
          target,
          contentRect: { width } as DOMRectReadOnly,
        } as ResizeObserverEntry,
      ],
      this as unknown as ResizeObserver,
    );
  }
}

function setScrollHeight(element: HTMLElement, value: number) {
  Object.defineProperty(element, "scrollHeight", {
    configurable: true,
    get: () => value,
  });
}

function renderInput(initial = "") {
  const ref = createRef<HTMLTextAreaElement>();
  const onValueChange = vi.fn();
  const onKeyDown = vi.fn();
  const result = render(
    <FormattedChatInput
      textareaRef={ref}
      value={initial}
      onValueChange={onValueChange}
      onKeyDown={onKeyDown}
      placeholder="Message room"
      ariaLabel="Message room"
    />,
  );
  const textarea = screen.getByRole("textbox", { name: "Message room" });
  return {
    ...result,
    ref,
    textarea,
    onValueChange,
    onKeyDown,
  };
}

describe("FormattedChatInput", () => {
  it("leaves an empty textarea natural-sized even if wrapped placeholder reports a large scrollHeight", () => {
    const { textarea } = renderInput("");
    setScrollHeight(textarea, 96);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(textarea.style.height).toBe("");
    expect(textarea).toHaveClass("focus-visible:outline-none");
    expect(textarea.parentElement?.className).toContain("focus-within:ring-2");
    expect(textarea.parentElement?.className).toContain("rounded-xl");
  });

  it("fits non-empty content up to the maximum composer height", () => {
    const { ref, textarea, rerender } = renderInput("");
    let height = 58;
    setScrollHeight(textarea, 58);
    Object.defineProperty(textarea, "scrollHeight", {
      configurable: true,
      get: () => height,
    });

    rerender(
      <FormattedChatInput
        textareaRef={ref}
        value="Hello there"
        onValueChange={vi.fn()}
        placeholder="Message room"
        ariaLabel="Message room"
      />,
    );
    expect(textarea.style.height).toBe("58px");

    height = 180;
    rerender(
      <FormattedChatInput
        textareaRef={ref}
        value="A much longer multi-line draft"
        onValueChange={vi.fn()}
        placeholder="Message room"
        ariaLabel="Message room"
      />,
    );
    expect(textarea.style.height).toBe("112px");
  });

  it("resizes when the layout width changes and clears height when emptied", async () => {
    vi.stubGlobal("ResizeObserver", MockResizeObserver);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) =>
      window.setTimeout(() => callback(performance.now()), 0),
    );
    MockResizeObserver.instances = [];
    const { ref, textarea, rerender } = renderInput("Short draft");
    let height = 40;
    Object.defineProperty(textarea, "scrollHeight", {
      configurable: true,
      get: () => height,
    });
    const observer = MockResizeObserver.instances[0];
    expect(observer).toBeTruthy();
    act(() => {
      observer.trigger(textarea, 320);
    });
    await waitFor(() => expect(textarea.style.height).toBe("40px"));

    height = 96;
    act(() => {
      observer.trigger(textarea, 220);
    });
    await waitFor(() => expect(textarea.style.height).toBe("96px"));

    height = 40;
    act(() => {
      observer.trigger(textarea, 760);
    });
    await waitFor(() => expect(textarea.style.height).toBe("40px"));

    rerender(
      <FormattedChatInput
        textareaRef={ref}
        value=""
        onValueChange={vi.fn()}
        placeholder="Message room"
        ariaLabel="Message room"
      />,
    );
    expect(textarea.style.height).toBe("");

    fireEvent.change(textarea, { target: { value: "New text" } });
    expect(screen.getByRole("textbox", { name: "Message room" })).toBeInTheDocument();
    await waitFor(() => expect(MockResizeObserver.instances[0].targets).toContain(textarea));
  });

  it("forwards input and keyboard events", () => {
    const { textarea, onValueChange, onKeyDown } = renderInput("Hi");
    fireEvent.change(textarea, { target: { value: "Hello" } });
    expect(onValueChange).toHaveBeenCalledWith("Hello");
    fireEvent.keyDown(textarea, { key: "Enter" });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });
});