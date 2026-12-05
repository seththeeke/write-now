import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { laterError, ShareDialog } from "../../../../src/components/share/ShareDialog";
import { createDevAuthService, memoryStore } from "../../../../src/services/dev/devAuthService";
import { createMemoryServices } from "../../../../src/services/memory/createMemoryServices";
import type { Services } from "../../../../src/services/types";
import { renderWithServices } from "../../support/render";

async function author(): Promise<Services> {
  const services = createMemoryServices(createDevAuthService(memoryStore()));
  await services.auth.signInAs({
    id: "dev-author",
    email: "a@writenow.test",
    label: "a",
    tier: "USER",
  });
  return services;
}

const local = (offsetMinutes: number): string => {
  const at = new Date(Date.now() + offsetMinutes * 60_000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${String(at.getFullYear())}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
};

describe("laterError", () => {
  it("needs a time 15 minutes to a year ahead", () => {
    const now = Date.UTC(2026, 11, 5, 12);
    expect(laterError("", now)).toBe("Choose a date and time.");
    expect(laterError(new Date(now + 60_000).toISOString(), now)).toMatch(/15 minutes/);
    expect(laterError(new Date(now + 400 * 86_400_000).toISOString(), now)).toMatch(
      /within a year/,
    );
    expect(laterError(new Date(now + 3_600_000).toISOString(), now)).toBeUndefined();
  });
});

describe("ShareDialog", () => {
  it("shares a sealed letter now with a recipient, warning about the one it replaces", async () => {
    const services = await author();
    const onDone = vi.fn();
    renderWithServices(
      <ShareDialog
        letterId="letter-code"
        currentRecipient="old@x.co"
        onClose={() => undefined}
        onDone={onDone}
      />,
      services,
    );
    const next = screen.getByRole("button", { name: "Next" });
    expect(next).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Their email"), "Bob@X.co");
    expect(screen.getByRole("note")).toHaveTextContent(
      "old@x.co will no longer be able to open this letter.",
    );
    await userEvent.click(next);
    await userEvent.click(screen.getByLabelText(/Secret code/));
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByLabelText("Their email")).toHaveValue("Bob@X.co");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText(/Share with bob@x.co by a secret code, now\./)).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText("Notify them by email"));
    await userEvent.click(screen.getByRole("button", { name: "Share" }));
    expect(await screen.findByRole("heading", { name: "Shared" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Secret code/)).toBeInTheDocument();
    expect(screen.getByText("recipient@writenow.test can no longer open it.")).toBeInTheDocument();
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    await userEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onDone).toHaveBeenCalled();
  });

  it("shares a QR code with anyone, where a secret code is not offered", async () => {
    renderWithServices(
      <ShareDialog
        letterId="letter-draft"
        currentRecipient={undefined}
        onClose={() => undefined}
        onDone={() => undefined}
      />,
      await author(),
    );
    await userEvent.click(screen.getByLabelText(/Anyone with the link/));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByLabelText(/Secret code/)).toBeDisabled();
    await userEvent.click(screen.getByLabelText(/QR code/));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByLabelText("Notify them by email")).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Share" }));
    expect(
      await screen.findByRole("img", { name: "QR code that opens the letter" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Download the QR code" })).toHaveAttribute("download");
  });

  it("schedules a share for later, checking the time", async () => {
    const services = await author();
    renderWithServices(
      <ShareDialog
        letterId="letter-draft"
        currentRecipient={undefined}
        onClose={() => undefined}
        onDone={() => undefined}
      />,
      services,
    );
    await userEvent.type(screen.getByLabelText("Their email"), "jo@x.co");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await userEvent.click(screen.getByLabelText(/^Later/));
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Send at"), local(5));
    expect(screen.getByText(/at least 15 minutes/)).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Send at"));
    await userEvent.type(screen.getByLabelText("Send at"), local(120));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await userEvent.click(screen.getByRole("button", { name: "Schedule" }));
    expect(await screen.findByText(/^Scheduled\. It sends/)).toBeInTheDocument();
    expect((await services.scheduled.list()).shares.map((share) => share.letterId)).toContain(
      "letter-draft",
    );
  });

  it("reports a failed share and cancels", async () => {
    const services = await author();
    services.letters.share = () => Promise.reject(new Error("Too many shares today."));
    const onClose = vi.fn();
    renderWithServices(
      <ShareDialog
        letterId="letter-draft"
        currentRecipient={undefined}
        onClose={onClose}
        onDone={() => undefined}
      />,
      services,
    );
    await userEvent.click(screen.getByLabelText(/Anyone with the link/));
    for (let step = 0; step < 3; step += 1)
      await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await userEvent.click(screen.getByRole("button", { name: "Share" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many shares today.");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });
});
