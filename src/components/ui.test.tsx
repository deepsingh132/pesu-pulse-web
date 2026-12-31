import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  ModalButton,
  ProgressBar,
  Skeleton,
  Toggle,
  cx,
} from "./ui";

describe("Modal shell", () => {
  it("keeps dialogs closed until open, locks scroll, labels itself and restores focus", () => {
    const trigger = document.createElement("button");
    trigger.textContent = "Open";
    document.body.appendChild(trigger);
    trigger.focus();

    const onClose = vi.fn();
    const { rerender } = render(
      <Modal open={false} onClose={onClose} title="Delete club" subtitle="This cannot be undone">
        <p>Body</p>
      </Modal>,
    );
    const dialog = document.querySelector("dialog.pulse-dialog") as HTMLDialogElement;
    expect(dialog).toBeTruthy();
    expect(dialog.hasAttribute("open")).toBe(false);
    expect(document.body.style.overflow).toBe("");

    rerender(
      <Modal
        open
        onClose={onClose}
        title="Delete club"
        subtitle="This cannot be undone"
        icon={ShieldCheck}
        tone="danger"
        wide
        footer={<ModalButton variant="primary">Confirm</ModalButton>}
      >
        <p>Body</p>
      </Modal>,
    );
    expect(dialog.hasAttribute("open")).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
    expect(dialog).toHaveClass("max-w-3xl");
    const heading = screen.getByRole("heading", { name: "Delete club" });
    expect(dialog.getAttribute("aria-labelledby")).toBe(heading.id);
    const subtitle = screen.getByText("This cannot be undone");
    expect(dialog.getAttribute("aria-describedby")).toBe(subtitle.id);
    expect(screen.getByRole("button", { name: "Confirm" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(3);

    rerender(
      <Modal open={false} onClose={onClose} title="Delete club">
        <p>Body</p>
      </Modal>,
    );
    expect(dialog.hasAttribute("open")).toBe(false);
    expect(document.body.style.overflow).toBe("");
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it("does not close when clicking inside the modal body", () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Test modal">
        <button type="button">Inside</button>
      </Modal>,
    );
    screen.getByText("Inside").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("supports controlled open/close state from page code", () => {
    function Example() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Launch
          </button>
          <Modal
            open={open}
            onClose={() => setOpen(false)}
            title="Controlled"
            footer={
              <ModalButton variant="ghost" onClick={() => setOpen(false)}>
                Done
              </ModalButton>
            }
          >
            Controlled body
          </Modal>
        </>
      );
    }
    render(<Example />);
    fireEvent.click(screen.getByRole("button", { name: "Launch" }));
    expect(screen.getByRole("heading", { name: "Controlled" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("heading", { name: "Controlled" })).not.toBeInTheDocument();
    expect(document.querySelector("dialog.pulse-dialog")?.hasAttribute("open")).toBe(false);
  });

  it("declares the hidden rule that overrides flex on closed dialogs", () => {
    const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
    expect(css).toMatch(/dialog\.pulse-dialog:not\(\[open\]\)\s*\{\s*display:\s*none;/);
  });

  it("uses an auto-basis scroller so iOS Safari does not collapse bottom-sheet content", () => {
    render(
      <Modal
        open
        onClose={() => undefined}
        title="Your Campus Stories"
        footer={<ModalButton variant="secondary">Close</ModalButton>}
      >
        <p>Story rows</p>
      </Modal>,
    );
    const body = document.querySelector("[data-modal-body]");
    expect(body).toBeTruthy();
    expect(body).toHaveClass("flex-auto", "min-h-0", "overflow-y-auto", "overscroll-contain");
    expect(body).not.toHaveClass("flex-1");

    const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
    expect(css).toMatch(
      /@media \(max-width: 639px\)\s*\{[\s\S]*?dialog\.pulse-dialog\s*\{[\s\S]*?height:\s*auto;[\s\S]*?max-height:\s*calc\(100dvh - 4\.875rem\);/,
    );
  });
});

describe("ModalButton", () => {
  it("supports variants, loading state and disabled state", () => {
    render(
      <ModalButton variant="danger" loading>
        Delete
      </ModalButton>,
    );
    const button = screen.getByRole("button", { name: "Delete" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button.className).toContain("bg-danger-bg");
  });

  it("renders all style variants and calls onClick when enabled", () => {
    const onClick = vi.fn();
    render(
      <>
        <ModalButton variant="primary" onClick={onClick}>
          Primary
        </ModalButton>
        <ModalButton variant="secondary">Secondary</ModalButton>
        <ModalButton variant="ghost">Ghost</ModalButton>
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Primary" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Secondary" }).className).toContain("bg-elevated");
    expect(screen.getByRole("button", { name: "Ghost" }).className).toContain("bg-transparent");
  });
});

describe("shared UI primitives", () => {
  it("renders buttons, badges, cards and skeletons", () => {
    const onClick = vi.fn();
    render(
      <>
        <Button onClick={onClick} loading size="md">
          Save
        </Button>
        <Button variant="secondary" size="sm" disabled>
          Secondary
        </Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Badge tone="lime">Live</Badge>
        <Badge tone="sky">Info</Badge>
        <Card className="p-4">
          <CardHeader title="Title" subtitle="Subtitle" action={<span>Action</span>} />
        </Card>
        <Skeleton className="h-4 w-10" />
      </>,
    );
    expect(screen.getByRole("button", { name: /Save/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Secondary" })).toBeDisabled();
    expect(screen.getByText("Title")).toBeInTheDocument();
    expect(screen.getByText("Subtitle")).toBeInTheDocument();
    expect(screen.getByText("Live")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Save/ }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it("supports toggle, progress, empty and error states, field/input and cx", () => {
    const onChange = vi.fn();
    const onRetry = vi.fn();
    render(
      <>
        <Toggle checked={false} onChange={onChange} label="Low data" description="Save bandwidth" />
        <ProgressBar value={60} target={75} label="Attendance" />
        <EmptyState title="Nothing here" body="Empty body" />
        <ErrorState title="Failed" onRetry={onRetry} />
        <Field label="Name" hint="Enter name">
          <Input aria-label="Name input" placeholder="Your name" />
        </Field>
      </>,
    );
    const toggle = screen.getByRole("checkbox", { name: /Low data/ });
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
    const bar = screen.getByRole("progressbar", { name: "Attendance" });
    expect(bar).toHaveAttribute("aria-valuenow", "60");
    expect(bar).toHaveAttribute("aria-valuetext", "60.0%, target 75%");
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.getByText("Enter name")).toBeInTheDocument();
    expect(screen.getByLabelText("Name input")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(cx("a", false, "b", undefined, "c")).toBe("a b c");
  });

  it("clamps progress values", () => {
    render(<ProgressBar value={-20} label="Low" />);
    expect(screen.getByRole("progressbar", { name: "Low" })).toHaveAttribute("aria-valuenow", "0");
  });
});