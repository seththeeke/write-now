import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AccountPage } from "../../../../src/pages/app/AccountPage";
import { leaveTo } from "../../../../src/routes/leave";
import { createDevAuthService, memoryStore } from "../../../../src/services/dev/devAuthService";
import { createMemoryServices } from "../../../../src/services/memory/createMemoryServices";
import type { Services } from "../../../../src/services/types";
import { renderWithServices } from "../../support/render";

async function signedIn(): Promise<Services> {
  const services = createMemoryServices(createDevAuthService(memoryStore()));
  await services.auth.signInAs({
    id: "dev-author",
    email: "dev-author@writenow.test",
    label: "Author",
    tier: "USER",
  });
  return services;
}

vi.mock("../../../../src/routes/leave", () => ({ leaveTo: vi.fn() }));

const failing = (): Promise<never> => Promise.reject(new Error("offline"));

describe("AccountPage", () => {
  it("shows the profile and saves names and preferences", async () => {
    const services = await signedIn();
    renderWithServices(<AccountPage />, services, "/account");
    expect(await screen.findByText("dev-author@writenow.test")).toBeInTheDocument();
    expect(screen.getByText("Free")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("First name"), "Ada");
    await userEvent.type(screen.getByLabelText("Last name"), "Lovelace");
    await userEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect((await services.account.me()).lastName).toBe("Lovelace");
    const opened = screen.getByRole("switch", { name: "Email me when my letter is opened" });
    expect(opened).toHaveAttribute("aria-checked", "true");
    await userEvent.click(opened);
    await waitFor(() => {
      expect(opened).toHaveAttribute("aria-checked", "false");
    });
    expect((await services.account.me()).preferences.emailOnOpened).toBe(false);
  });

  it("unblocks a sender and shows the empty list", async () => {
    renderWithServices(<AccountPage />, await signedIn(), "/account");
    await screen.findAllByText("unwanted@example.test");
    await userEvent.click(screen.getByRole("button", { name: "Unblock unwanted@example.test" }));
    expect(await screen.findByText("You have not blocked anyone.")).toBeInTheDocument();
  });

  it("says when saving, loading or unblocking fails", async () => {
    const services = await signedIn();
    renderWithServices(
      <AccountPage />,
      {
        ...services,
        account: {
          ...services.account,
          update: failing,
          unblock: failing,
          blocks: vi
            .fn()
            .mockRejectedValueOnce(new Error("x"))
            .mockImplementation(() => services.account.blocks()),
        },
      },
      "/account",
    );
    await userEvent.click(await screen.findByRole("button", { name: "Save name" }));
    expect(await screen.findByText("We could not save your name. Try again.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("switch", { name: "Email me when I share a letter" }));
    expect(
      await screen.findByText("We could not save that change. Try again."),
    ).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await userEvent.click(await screen.findByRole("button", { name: /^Unblock/ }));
    expect(
      await screen.findByText("We could not unblock that sender. Try again."),
    ).toBeInTheDocument();
  });

  it("deletes the account only after the typed confirmation, then signs out and reloads home", async () => {
    const services = await signedIn();
    renderWithServices(<AccountPage />, services, "/account");
    await userEvent.click(await screen.findByRole("button", { name: "Delete account" }));
    const dialog = screen.getByRole("dialog", { name: "Delete your account" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Keep my account" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Delete account" }));
    const again = screen.getByRole("dialog", { name: "Delete your account" });
    const confirm = within(again).getByRole("button", { name: "Delete forever" });
    expect(confirm).toBeDisabled();
    await userEvent.type(within(again).getByLabelText("Type DELETE to confirm"), "DELETE");
    await userEvent.click(confirm);
    await waitFor(() => {
      expect(leaveTo).toHaveBeenCalledWith("/");
    });
    expect(await services.auth.currentUser()).toBeNull();
  });

  it("says when deletion fails and keeps the dialog open", async () => {
    const services = await signedIn();
    renderWithServices(
      <AccountPage />,
      { ...services, account: { ...services.account, deleteAccount: failing } },
      "/account",
    );
    await userEvent.click(await screen.findByRole("button", { name: "Delete account" }));
    await userEvent.type(screen.getByLabelText("Type DELETE to confirm"), "DELETE");
    await userEvent.click(screen.getByRole("button", { name: "Delete forever" }));
    expect(
      await screen.findByText("We could not delete your account. Try again."),
    ).toBeInTheDocument();
  });

  it("waits for the session", () => {
    renderWithServices(
      <AccountPage />,
      createMemoryServices(createDevAuthService(memoryStore())),
      "/account",
    );
    expect(screen.getByText("Loading your account")).toBeInTheDocument();
  });
});
