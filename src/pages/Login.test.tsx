import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LoginPage } from "./Login";

const auth = vi.hoisted(() => ({
  register: vi.fn(),
  login: vi.fn(),
  loginWithPasskey: vi.fn(),
  verifyMfa: vi.fn(),
}));

vi.mock("../context/Auth", () => ({
  useAuth: () => ({
    user: null,
    login: auth.login,
    loginWithPasskey: auth.loginWithPasskey,
    register: auth.register,
    verifyMfa: auth.verifyMfa,
  }),
}));

const desktopMatchMedia = window.matchMedia;

afterEach(() => {
  window.matchMedia = desktopMatchMedia;
});

function mockMobileViewport() {
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes("max-width: 1023px"),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  auth.register.mockReset();
  auth.login.mockReset();
  auth.loginWithPasskey.mockReset();
  auth.verifyMfa.mockReset();
});

function renderInviteRegistration() {
  return render(
    <MemoryRouter initialEntries={["/login?invite=ABC12345"]}>
      <LoginPage />
    </MemoryRouter>,
  );
}

describe("LoginPage", () => {
  it("frames the full platform without retired sign-in wording", () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(
      screen.getAllByText(/Your whole semester, on one pulse/i).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(
        /Sign in to pick up your classes, exams, materials and study decks/i,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/keyring/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/leaderboard/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/bunk budget/i)).not.toBeInTheDocument();
  });

  it("explains email verification and sign-in on the register tab", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <LoginPage />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(
      screen.getByText("Verify your email, then sign in with your new account."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Required. Shown on your profile and to classmates."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/link your PESU Academy/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/leaderboard/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/keyring/i)).not.toBeInTheDocument();
  });
});

describe("LoginPage registration", () => {
  it("requires a non-blank name and submits the normalized value", async () => {
    auth.register.mockResolvedValue({ id: 1, email: "aarav@example.com" });
    const user = userEvent.setup();
    const { container } = renderInviteRegistration();

    const name = screen.getByLabelText(/Your name/i);
    const email = screen.getByLabelText(/Email/i);
    const password = screen.getByLabelText(/Password/i);
    expect(name).toBeRequired();
    expect(name).toHaveAttribute("maxlength", "120");

    await user.type(email, "aarav@example.com");
    await user.type(password, "supersecret123");
    await user.type(name, "   ");
    const submit = container.querySelector('button[type="submit"]');
    expect(submit).not.toBeNull();
    await user.click(submit as HTMLButtonElement);

    expect(auth.register).not.toHaveBeenCalled();
    expect(screen.getByText("Name is required.")).toBeInTheDocument();

    await user.clear(name);
    await user.type(name, "  Aarav   Sharma  ");
    await user.click(submit as HTMLButtonElement);

    await waitFor(() =>
      expect(auth.register).toHaveBeenCalledWith({
        email: "aarav@example.com",
        password: "supersecret123",
        display_name: "Aarav Sharma",
        invite_code: "ABC12345",
      }),
    );
  });
});

describe("LoginPage mobile redesign", () => {
  beforeEach(() => {
    mockMobileViewport();
  });

  it("renders the compact capability strip, auth dock and register fields", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(container.querySelector(".auth-mobile")).not.toBeNull();
    expect(
      screen.getByRole("group", { name: "Pulse capabilities" }),
    ).toBeInTheDocument();
    for (const label of ["Today", "Exams", "Study", "Class"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.queryByText("Everything in one place")).not.toBeInTheDocument();
    expect(screen.getByText("New accounts need admin approval.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByLabelText("Your name")).toBeInTheDocument();
    expect(screen.getByLabelText("Invite code")).toBeInTheDocument();
    expect(
      screen.queryByRole("group", { name: "Pulse capabilities" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("Verify your email, then sign in with your new account."),
    ).toBeInTheDocument();
  });

  it("shows login failures as an alert", async () => {
    auth.login.mockRejectedValue(new Error("Denied"));
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <LoginPage />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Email"), "demo@example.com");
    await user.type(screen.getByLabelText("Password"), "demo1234");
    await user.click(
      container.querySelector('button[type="submit"]') as HTMLButtonElement,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong.",
    );
  });

  it("supports recovery-code MFA sign-in from the mobile verification dock", async () => {
    auth.login.mockResolvedValue({
      mfa_required: true,
      challenge: "challenge-1",
      expires_in: 300,
    });
    auth.verifyMfa.mockResolvedValue({ id: 1, email: "demo@example.com" });
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <LoginPage />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Email"), "demo@example.com");
    await user.type(screen.getByLabelText("Password"), "demo1234");
    await user.click(
      container.querySelector('button[type="submit"]') as HTMLButtonElement,
    );

    expect(
      await screen.findByRole("heading", { name: /Two-factor verification/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByLabelText(/Digit \d of 6/)).toHaveLength(6);
    expect(
      container.querySelector('button[type="submit"]') as HTMLButtonElement,
    ).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "recovery code" }));
    await user.type(screen.getByLabelText("Recovery code"), "abcd1-2345e");
    await user.click(
      container.querySelector('button[type="submit"]') as HTMLButtonElement,
    );

    await waitFor(() =>
      expect(auth.verifyMfa).toHaveBeenCalledWith(
        "challenge-1",
        "ABCD1-2345E",
      ),
    );
  });

  it("submits the normalized mobile registration payload", async () => {
    auth.register.mockResolvedValue({ id: 1, email: "aarav@example.com" });
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter initialEntries={["/login?invite=K7QM3XPZ"]}>
        <LoginPage />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Your name"), "  Aarav   Sharma  ");
    await user.type(screen.getByLabelText("Email"), "aarav@example.com");
    await user.type(screen.getByLabelText("Password"), "supersecret123");
    await user.click(
      container.querySelector('button[type="submit"]') as HTMLButtonElement,
    );

    await waitFor(() =>
      expect(auth.register).toHaveBeenCalledWith({
        email: "aarav@example.com",
        password: "supersecret123",
        display_name: "Aarav Sharma",
        invite_code: "K7QM3XPZ",
      }),
    );
  });
});
