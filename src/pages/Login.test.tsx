import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LoginPage } from "./Login";

const auth = vi.hoisted(() => ({
  register: vi.fn(),
  login: vi.fn(),
  verifyMfa: vi.fn(),
}));

vi.mock("../context/Auth", () => ({
  useAuth: () => ({
    user: null,
    login: auth.login,
    register: auth.register,
    verifyMfa: auth.verifyMfa,
  }),
}));

beforeEach(() => {
  auth.register.mockReset();
  auth.login.mockReset();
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
