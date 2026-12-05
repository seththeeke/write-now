import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { InboxPage } from "../../../../src/pages/app/InboxPage";
import { ScheduledPage } from "../../../../src/pages/app/ScheduledPage";
import { failing, signedIn } from "../../support/library";
import { renderWithServices } from "../../support/render";

describe("InboxPage", () => {
  it("shows sealed letters as envelopes and open ones with a preview", async () => {
    renderWithServices(<InboxPage />, await signedIn("dev-recipient"));
    expect(await screen.findByRole("heading", { name: "A secret for Riley" })).toBeInTheDocument();
    expect(screen.getByText("Enter the code to open")).toBeInTheDocument();
    expect(screen.getByText(/I found a new place downtown/)).toBeInTheDocument();
    expect(screen.getAllByText(/^From Avery/)).toHaveLength(2);
  });

  it("shows the empty and error states, and loads more", async () => {
    const { unmount } = renderWithServices(<InboxPage />, await signedIn("dev-author"));
    expect(await screen.findByRole("heading", { name: "Your inbox is empty" })).toBeInTheDocument();
    unmount();
    const services = await signedIn("dev-recipient");
    const list = vi.fn(failing);
    const second = renderWithServices(<InboxPage />, {
      ...services,
      inbox: { ...services.inbox, list },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(list).toHaveBeenCalledTimes(2);
    second.unmount();
    const page = await services.inbox.list();
    const paged = vi.fn((cursor?: string) =>
      Promise.resolve(
        cursor === undefined
          ? { letters: page.letters.slice(0, 1), cursor: "c" }
          : { letters: page.letters.slice(1).map((letter) => ({ ...letter, title: "" })) },
      ),
    );
    renderWithServices(<InboxPage />, { ...services, inbox: { ...services.inbox, list: paged } });
    await userEvent.click(await screen.findByRole("button", { name: "Load more letters" }));
    expect(await screen.findByRole("heading", { name: "Untitled letter" })).toBeInTheDocument();
  });
});

describe("ScheduledPage", () => {
  it("lists pending shares in local time and cancels one after confirming", async () => {
    renderWithServices(<ScheduledPage />, await signedIn("dev-author"));
    expect(await screen.findByRole("heading", { name: "Happy birthday, Jo" })).toBeInTheDocument();
    expect(screen.getByText(/by link to jo@example.com/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Keep it" }));
    expect(screen.getByRole("heading", { name: "Happy birthday, Jo" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel share" }));
    expect(await screen.findByRole("heading", { name: "Nothing scheduled" })).toBeInTheDocument();
  });

  it("shows errors from loading and cancelling", async () => {
    const services = await signedIn("dev-author");
    const list = vi.fn(failing);
    const { unmount } = renderWithServices(<ScheduledPage />, {
      ...services,
      scheduled: { ...services.scheduled, list },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(list).toHaveBeenCalledTimes(2);
    unmount();
    renderWithServices(<ScheduledPage />, {
      ...services,
      scheduled: {
        list: () =>
          Promise.resolve({
            shares: [
              {
                letterId: "x",
                title: "",
                mode: "QR_CODE",
                visibility: "PUBLIC",
                sendAt: "2027-01-01T08:00",
                timeZone: "UTC",
              },
            ],
          }),
        cancel: () => Promise.reject(new Error("Too late to cancel.")),
      },
    });
    expect(await screen.findByText(/as a QR code$/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Untitled letter" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel share" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too late to cancel.");
  });
});
