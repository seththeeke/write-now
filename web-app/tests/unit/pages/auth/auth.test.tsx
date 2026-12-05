import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Outlet, type RouteObject } from "react-router";
import { LibraryPage } from "../../../../src/pages/app/LibraryPage";
import {
  ForgotPasswordPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from "../../../../src/pages/auth/RecoveryPages";
import { returnPath, SignInPage } from "../../../../src/pages/auth/SignInPage";
import { SignUpPage } from "../../../../src/pages/auth/SignUpPage";
import { RequireUser } from "../../../../src/routes/RequireUser";
import { Layout } from "../../../../src/routes/routes";
import { createDevAuthService, memoryStore } from "../../../../src/services/dev/devAuthService";
import { createMemoryServices } from "../../../../src/services/memory/createMemoryServices";
import type { AuthService, Services } from "../../../../src/services/types";
import { renderRoutes } from "../../support/render";

const at = (label: string) => <p>{label}</p>;
const TABLE: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: "/", element: at("home page") },
      { path: "/signin", element: <SignInPage /> },
      { path: "/signup", element: <SignUpPage /> },
      { path: "/verify-email", element: <VerifyEmailPage /> },
      { path: "/forgot-password", element: <ForgotPasswordPage /> },
      { path: "/reset-password", element: <ResetPasswordPage /> },
      { path: "/terms", element: at("terms page") },
      {
        element: <RequireUser />,
        children: [
          { path: "/library", element: <LibraryPage /> },
          { path: "/write", element: at("write page") },
        ],
      },
    ],
  },
  { path: "/bare", element: <Outlet /> },
];

function services(auth: Partial<AuthService> = {}): Services {
  const base = createMemoryServices(createDevAuthService(memoryStore()));
  return { ...base, auth: { ...base.auth, ...auth } };
}

describe("returnPath", () => {
  it("returns only same-site paths, else the library", () => {
    expect(returnPath({ from: "/write?x=1" })).toBe("/write?x=1");
    expect(returnPath({ from: "//evil.example" })).toBe("/library");
    expect(returnPath({ from: 5 })).toBe("/library");
    expect(returnPath(null)).toBe("/library");
  });
});

describe("signing in", () => {
  it("sends a signed-out visitor to sign in and back to the page they wanted", async () => {
    const { router } = renderRoutes(TABLE, "/write", services());
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Email"), "author@writenow.test");
    await userEvent.type(screen.getByLabelText("Password"), "Secret123");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("write page")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/write");
    expect(
      screen.getByRole("button", { name: "Account menu for author@writenow.test" }),
    ).toBeInTheDocument();
  });

  it("signs in from the local user picker and signs out from the user menu", async () => {
    const { router } = renderRoutes(TABLE, "/signin", services());
    await userEvent.click(await screen.findByRole("button", { name: "An admin" }));
    expect(await screen.findByRole("heading", { name: "Your letters" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Account menu/ }));
    expect(screen.getByRole("menuitem", { name: "Admin" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/");
    });
    expect(await screen.findByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });

  it("routes unconfirmed users to verification and migrated users to the reset notice, and shows errors", async () => {
    const signIn = vi
      .fn()
      .mockResolvedValueOnce({ status: "CONFIRM_SIGN_UP" })
      .mockResolvedValueOnce({ status: "RESET_REQUIRED" })
      .mockRejectedValueOnce(new Error("Incorrect username or password."));
    const { router } = renderRoutes(TABLE, "/signin", services({ signIn }));
    const submit = async () => {
      await userEvent.clear(screen.getByLabelText("Email"));
      await userEvent.type(screen.getByLabelText("Email"), "old@example.com");
      await userEvent.type(screen.getByLabelText("Password"), "x");
      await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    };
    await screen.findByRole("heading", { name: "Sign in" });
    await submit();
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/verify-email");
    });
    await router.navigate("/signin");
    await screen.findByRole("heading", { name: "Sign in" });
    await submit();
    expect(
      await screen.findByText(
        "We moved WriteNow to a new home. Check your email for a reset code.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue("old@example.com");
    await router.navigate("/signin");
    await screen.findByRole("heading", { name: "Sign in" });
    await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect username or password.");
    expect(screen.getByText(/Had an account before WriteNow moved/)).toBeInTheDocument();
  });

  it("shows the Terms screen to a user on older terms", async () => {
    const base = services();
    await base.auth.signInAs({
      id: "dev-author",
      email: "author@writenow.test",
      label: "a",
      tier: "USER",
    });
    await base.account.update({ termsAcceptedVersion: "2020-01-01" });
    renderRoutes(TABLE, "/library", base);
    await userEvent.click(await screen.findByRole("button", { name: /I accept the terms/ }));
    expect(await screen.findByRole("heading", { name: "Your letters" })).toBeInTheDocument();
  });
});

describe("signing up and recovering", () => {
  it("validates sign-up, then verifies the email and lands in the library with the names saved", async () => {
    const base = services();
    const { router } = renderRoutes(TABLE, "/signup", base);
    await userEvent.click(await screen.findByRole("button", { name: "Create account" }));
    expect(screen.getByRole("alert")).toHaveTextContent("valid email");
    await userEvent.type(screen.getByLabelText("Email"), "new@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "weak");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByRole("alert")).toHaveTextContent("stronger password");
    await userEvent.clear(screen.getByLabelText("Password"));
    await userEvent.type(screen.getByLabelText("Password"), "Strong123");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Accept the terms");
    await userEvent.type(screen.getByLabelText("First name (optional)"), "Nia");
    await userEvent.type(screen.getByLabelText("Last name (optional)"), "Lee");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/verify-email");
    });
    await userEvent.click(await screen.findByRole("button", { name: "Send a new code" }));
    expect(await screen.findByText("A new code is on its way.")).toBeInTheDocument();
    await userEvent.type(await screen.findByLabelText("Verification code"), "123456");
    await userEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(
      await screen.findByRole("heading", { name: "Your letters" }, { timeout: 5000 }),
    ).toBeInTheDocument();
    await waitFor(
      async () => {
        expect((await base.account.me()).firstName).toBe("Nia");
      },
      { timeout: 5000 },
    );
  });

  it("requests a reset code and sets a new password", async () => {
    const { router } = renderRoutes(TABLE, "/forgot-password", services());
    await userEvent.type(await screen.findByLabelText("Email"), "a@b.co");
    await userEvent.click(screen.getByRole("button", { name: "Send code" }));
    await waitFor(() => {
      expect(router.state.location.search).toBe("?email=a%40b.co");
    });
    expect(
      screen.getByText("Enter the code we emailed you and choose a new password."),
    ).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Reset code"), "1");
    await userEvent.type(screen.getByLabelText("New password"), "short");
    await userEvent.click(screen.getByRole("button", { name: "Set password" }));
    expect(screen.getByRole("alert")).toHaveTextContent("stronger password");
    await userEvent.click(screen.getByRole("button", { name: "Send a new code" }));
    expect(await screen.findByText("A new code is on its way.")).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("New password"));
    await userEvent.type(screen.getByLabelText("New password"), "Better123");
    await userEvent.click(screen.getByRole("button", { name: "Set password" }));
    expect(
      await screen.findByText("Your password is set. Sign in with it now."),
    ).toBeInTheDocument();
  });
});
