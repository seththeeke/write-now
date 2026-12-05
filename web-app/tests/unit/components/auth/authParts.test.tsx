import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  authErrorMessage,
  FormError,
  formText,
  meetsPasswordRules,
} from "../../../../src/components/auth/AuthCard";
import { DevUserPicker } from "../../../../src/components/auth/DevUserPicker";
import { rememberPendingProfile } from "../../../../src/hooks/useSession";
import { ResetPasswordPage, VerifyEmailPage } from "../../../../src/pages/auth/RecoveryPages";
import { SignUpPage } from "../../../../src/pages/auth/SignUpPage";
import { createDevAuthService, memoryStore } from "../../../../src/services/dev/devAuthService";
import { createMemoryServices } from "../../../../src/services/memory/createMemoryServices";
import { renderRoutes } from "../../support/render";

describe("auth helpers", () => {
  it("check passwords, read form text and word errors", () => {
    expect(meetsPasswordRules("Abcdefg1")).toBe(true);
    for (const weak of ["Abc1", "abcdefg1", "ABCDEFG1", "Abcdefgh"])
      expect(meetsPasswordRules(weak)).toBe(false);
    const data = new FormData();
    data.set("name", "Ada");
    data.set("file", new Blob(["x"]));
    expect(formText(data, "name")).toBe("Ada");
    expect(formText(data, "file")).toBe("");
    expect(formText(data, "missing")).toBe("");
    expect(authErrorMessage(null)).toBeUndefined();
    expect(authErrorMessage(new Error(""))).toBe("Something went wrong. Try again.");
    const { container } = render(<FormError message={undefined} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("render no picker without dev users", () => {
    const { container } = render(<DevUserPicker users={[]} onPick={() => undefined} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("remember sign-up names only when given", () => {
    const store = { setItem: vi.fn() };
    rememberPendingProfile({}, store);
    expect(store.setItem).not.toHaveBeenCalled();
    rememberPendingProfile({ acceptedTerms: true, firstName: "A" }, store);
    expect(store.setItem).toHaveBeenCalledWith(
      "writenow.pendingProfile",
      '{"acceptedTerms":true,"firstName":"A"}',
    );
  });
});

describe("auth page failures", () => {
  const failing = () => {
    const base = createMemoryServices(createDevAuthService(memoryStore()));
    const fail = () => Promise.reject(new Error("Code mismatch."));
    return {
      ...base,
      auth: { ...base.auth, signUp: fail, confirmSignUp: fail, confirmPasswordReset: fail },
    };
  };

  it("show sign-up, verification and reset errors, with no email in the address", async () => {
    const signUp = renderRoutes(
      [{ path: "/signup", element: <SignUpPage /> }],
      "/signup",
      failing(),
    );
    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.type(screen.getByLabelText("Password"), "Strong123");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Code mismatch.");
    signUp.unmount();

    const verify = renderRoutes(
      [{ path: "/verify-email", element: <VerifyEmailPage /> }],
      "/verify-email",
      failing(),
    );
    expect(screen.getByText(/We sent a code to \./)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Verification code"), "1");
    await userEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Code mismatch.");
    verify.unmount();

    renderRoutes(
      [{ path: "/reset-password", element: <ResetPasswordPage /> }],
      "/reset-password",
      failing(),
    );
    expect(screen.getByLabelText("Email")).toHaveValue("");
    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.type(screen.getByLabelText("Reset code"), "1");
    await userEvent.type(screen.getByLabelText("New password"), "Better123");
    await userEvent.click(screen.getByRole("button", { name: "Set password" }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Code mismatch.");
    });
  });
});
