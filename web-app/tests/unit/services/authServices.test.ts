import { describe, expect, it, vi } from "vitest";
import { createDevAuthService, memoryStore } from "../../../src/services/dev/devAuthService";
import { apiRequest } from "../../../src/services/live/http";
import {
  createAmplifyAuthService,
  type AmplifyAuth,
} from "../../../src/services/live/amplifyAuthService";
import { createLiveAccountService } from "../../../src/services/live/liveAccountService";
import { createMemoryAccountService } from "../../../src/services/memory/memoryAccountService";
import { jsonResponse } from "../support/render";

describe("dev auth service", () => {
  it("signs in as picked or typed users and signs requests with x-dev-caller", async () => {
    const auth = createDevAuthService(memoryStore());
    expect(await auth.currentUser()).toBeNull();
    expect(await auth.authHeaders()).toEqual({});
    await auth.signInAs(auth.devUsers()[3] ?? { id: "", email: "", label: "", tier: "USER" });
    expect(await auth.authHeaders()).toEqual({
      "x-dev-caller": "ADMIN:dev-admin:admin@writenow.test",
    });
    expect(await auth.signIn(" New@Example.com ", "any")).toEqual({ status: "SIGNED_IN" });
    expect(await auth.currentUser()).toEqual({
      id: "dev-new@example.com",
      email: "new@example.com",
    });
    await auth.signUp({ email: "author@writenow.test", password: "x" });
    expect((await auth.currentUser())?.id).toBe("dev-author");
    await Promise.all([
      auth.confirmSignUp("a", "1"),
      auth.resendCode("a"),
      auth.requestPasswordReset("a"),
      auth.confirmPasswordReset("a", "1", "p"),
    ]);
    await auth.signOut();
    expect(await auth.currentUser()).toBeNull();
  });

  it("treats unreadable stored state as signed out", async () => {
    const store = memoryStore();
    store.setItem("writenow.devUser", "{broken");
    expect(await createDevAuthService(store).currentUser()).toBeNull();
  });
});

function fakeAmplify(overrides: Partial<AmplifyAuth> = {}): AmplifyAuth {
  const token = { toString: () => "id-token", payload: { sub: "sub-1", email: "ada@example.com" } };
  return {
    configure: vi.fn(),
    fetchAuthSession: vi.fn(() => Promise.resolve({ tokens: { idToken: token } })) as never,
    signIn: vi.fn(() =>
      Promise.resolve({ isSignedIn: true, nextStep: { signInStep: "DONE" } }),
    ) as never,
    signUp: vi.fn(() => Promise.resolve({})) as never,
    confirmSignUp: vi.fn(() =>
      Promise.resolve({ nextStep: { signUpStep: "COMPLETE_AUTO_SIGN_IN" } }),
    ) as never,
    autoSignIn: vi.fn(() => Promise.resolve({})) as never,
    resendSignUpCode: vi.fn(() => Promise.resolve({})),
    resetPassword: vi.fn(() => Promise.resolve({})) as never,
    confirmResetPassword: vi.fn(() => Promise.resolve()),
    signOut: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
}

const COGNITO = {
  mode: "cognito" as const,
  region: "us-east-1",
  userPoolId: "us-east-1_x",
  userPoolClientId: "c",
};
const named = (name: string): Error => Object.assign(new Error(name), { name });

describe("Amplify auth service", () => {
  it("reads the user and bearer token from the session", async () => {
    const configure = vi.fn();
    const auth = createAmplifyAuthService(COGNITO, fakeAmplify({ configure }));
    expect(configure).toHaveBeenCalledWith(COGNITO);
    expect(await auth.currentUser()).toEqual({ id: "sub-1", email: "ada@example.com" });
    expect(await auth.authHeaders()).toEqual({ authorization: "Bearer id-token" });
    expect(auth.devUsers()).toEqual([]);
    await expect(auth.signInAs({ id: "x", email: "x", label: "x", tier: "USER" })).rejects.toThrow(
      "Dev users",
    );
  });

  it("is signed out without tokens or when the session fails", async () => {
    const empty = createAmplifyAuthService(
      COGNITO,
      fakeAmplify({ fetchAuthSession: vi.fn(() => Promise.resolve({})) }),
    );
    expect(await empty.currentUser()).toBeNull();
    expect(await empty.authHeaders()).toEqual({});
    const failing = createAmplifyAuthService(
      COGNITO,
      fakeAmplify({ fetchAuthSession: vi.fn(() => Promise.reject(new Error("x"))) }),
    );
    expect(await failing.currentUser()).toBeNull();
    const odd = createAmplifyAuthService(
      COGNITO,
      fakeAmplify({
        fetchAuthSession: vi.fn(() =>
          Promise.resolve({ tokens: { idToken: { toString: () => "t", payload: {} } } }),
        ) as never,
      }),
    );
    expect(await odd.currentUser()).toEqual({ id: "", email: "" });
  });

  it("maps sign-in outcomes: done, unconfirmed, migrated reset, and other failures", async () => {
    const steps = (signInStep: string) =>
      fakeAmplify({ signIn: vi.fn(() => Promise.resolve({ nextStep: { signInStep } })) as never });
    expect(await createAmplifyAuthService(COGNITO, steps("DONE")).signIn("a", "p")).toEqual({
      status: "SIGNED_IN",
    });
    const unconfirmed = steps("CONFIRM_SIGN_UP");
    expect(await createAmplifyAuthService(COGNITO, unconfirmed).signIn("a", "p")).toEqual({
      status: "CONFIRM_SIGN_UP",
    });
    expect(unconfirmed.resendSignUpCode).toHaveBeenCalledWith({ username: "a" });
    expect(
      await createAmplifyAuthService(COGNITO, steps("RESET_PASSWORD")).signIn("a", "p"),
    ).toEqual({ status: "RESET_REQUIRED" });
    const throwing = (error: Error) =>
      createAmplifyAuthService(
        COGNITO,
        fakeAmplify({ signIn: vi.fn(() => Promise.reject(error)) }),
      );
    expect(await throwing(named("PasswordResetRequiredException")).signIn("a", "p")).toEqual({
      status: "RESET_REQUIRED",
    });
    expect(await throwing(named("UserNotConfirmedException")).signIn("a", "p")).toEqual({
      status: "CONFIRM_SIGN_UP",
    });
    await expect(throwing(named("NotAuthorizedException")).signIn("a", "p")).rejects.toThrow(
      "NotAuthorizedException",
    );
  });

  it("signs up with auto sign-in, confirms, resends, resets and signs out", async () => {
    const sdk = fakeAmplify();
    const auth = createAmplifyAuthService(COGNITO, sdk);
    await auth.signUp({ email: "a@b.co", password: "Pass1234" });
    expect(sdk.signUp).toHaveBeenCalledWith({
      username: "a@b.co",
      password: "Pass1234",
      options: { userAttributes: { email: "a@b.co" }, autoSignIn: true },
    });
    await auth.confirmSignUp("a@b.co", "123");
    expect(sdk.autoSignIn).toHaveBeenCalledOnce();
    const noAuto = fakeAmplify({
      confirmSignUp: vi.fn(() => Promise.resolve({ nextStep: { signUpStep: "DONE" } })) as never,
    });
    await createAmplifyAuthService(COGNITO, noAuto).confirmSignUp("a", "1");
    expect(noAuto.autoSignIn).not.toHaveBeenCalled();
    await auth.resendCode("a@b.co");
    await auth.requestPasswordReset("a@b.co");
    await auth.confirmPasswordReset("a@b.co", "1", "New1pass");
    expect(sdk.confirmResetPassword).toHaveBeenCalledWith({
      username: "a@b.co",
      confirmationCode: "1",
      newPassword: "New1pass",
    });
    await auth.signOut();
    expect(sdk.signOut).toHaveBeenCalledOnce();
  });
});

describe("account services", () => {
  it("live: GET and PATCH /v1/me with the auth headers", async () => {
    const me = {
      id: "a",
      email: "a@b.co",
      tier: "FREE",
      isAdmin: false,
      preferences: { emailOnShareConfirmation: true, emailOnReceived: true, emailOnOpened: true },
      currentTermsVersion: "2026-12-01",
      createdTimestamp: 1,
    };
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse(200, me))
      .mockResolvedValueOnce(jsonResponse(200, { ...me, firstName: "A" }));
    const service = createLiveAccountService("https://api.x", () =>
      Promise.resolve({ authorization: "Bearer t" }),
    );
    await expect(service.me()).resolves.toEqual(me);
    await expect(service.update({ firstName: "A" })).resolves.toMatchObject({ firstName: "A" });
    expect(fetchSpy.mock.calls[1]?.[1]).toMatchObject({
      method: "PATCH",
      headers: { authorization: "Bearer t", "content-type": "application/json" },
      body: '{"firstName":"A"}',
    });
    vi.restoreAllMocks();
  });

  it("live: blocks, unblock and account deletion", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse(200, { blocks: [{ accountId: "x y", name: "X", createdAt: 1 }] }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const service = createLiveAccountService("https://api.x", () => Promise.resolve({}));
    await expect(service.blocks()).resolves.toEqual({
      blocks: [{ accountId: "x y", name: "X", createdAt: 1 }],
    });
    await service.unblock("x y");
    await service.deleteAccount();
    expect(fetchSpy.mock.calls[1]?.[0]).toBe("https://api.x/v1/blocks/x%20y");
    expect(fetchSpy.mock.calls[1]?.[1]).toMatchObject({ method: "DELETE" });
    expect(fetchSpy.mock.calls[2]?.[1]).toMatchObject({
      method: "DELETE",
      body: '{"confirm":"DELETE"}',
    });
    vi.restoreAllMocks();
  });

  it("memory: blocks start with one sender, unblock removes it, deletion forgets the account", async () => {
    const auth = createDevAuthService(memoryStore());
    const service = createMemoryAccountService(auth);
    await service.deleteAccount();
    await auth.signInAs({
      id: "dev-author",
      email: "dev-author@writenow.test",
      label: "Author",
      tier: "USER",
    });
    const { blocks } = await service.blocks();
    expect(blocks).toHaveLength(1);
    await service.unblock(blocks[0]?.accountId ?? "");
    expect((await service.blocks()).blocks).toEqual([]);
    await service.update({ firstName: "Ada" });
    await service.deleteAccount();
    expect((await service.me()).firstName).toBeUndefined();
    expect((await service.blocks()).blocks).toHaveLength(1);
  });

  it("memory: one account per dev user, updatable", async () => {
    const auth = createDevAuthService(memoryStore());
    const service = createMemoryAccountService(auth);
    await expect(service.me()).rejects.toThrow("Sign in");
    await auth.signInAs({ id: "dev-premium", email: "p@x.co", label: "p", tier: "USER" });
    expect(await service.me()).toMatchObject({ tier: "PREMIUM", isAdmin: false });
    const updated = await service.update({
      firstName: "P",
      lastName: "Q",
      termsAcceptedVersion: "2027-01-01",
      emailOnOpened: false,
    });
    expect(updated).toMatchObject({
      firstName: "P",
      lastName: "Q",
      termsAcceptedVersion: "2027-01-01",
      preferences: { emailOnOpened: false, emailOnReceived: true },
    });
    expect(await service.me()).toEqual(updated);
    await auth.signInAs({
      id: "dev-admin",
      email: "admin@writenow.test",
      label: "a",
      tier: "ADMIN",
    });
    expect((await service.me()).isAdmin).toBe(true);
    expect(await service.update({})).toMatchObject({ isAdmin: true });
    await auth.signOut();
    await expect(service.update({})).rejects.toThrow("Sign in");
  });
});

describe("apiRequest", () => {
  it("handles 204 responses and error bodies that are not JSON", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response("no", { status: 500 }));
    await expect(
      apiRequest("https://api.x", "/v1/y", { method: "DELETE", fetchFn }),
    ).resolves.toBeUndefined();
    await expect(apiRequest("https://api.x", "/v1/y", { fetchFn })).rejects.toMatchObject({
      status: 500,
      code: "HTTP_ERROR",
    });
  });
});
