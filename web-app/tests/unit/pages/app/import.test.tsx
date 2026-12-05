import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ImportPage } from "../../../../src/pages/app/ImportPage";
import { createDevAuthService, memoryStore } from "../../../../src/services/dev/devAuthService";
import { createMemoryServices } from "../../../../src/services/memory/createMemoryServices";
import type { Services } from "../../../../src/services/types";
import { renderWithServices } from "../../support/render";

vi.mock("../../../../src/letter/photos", () => ({
  preparePhoto: (file: Blob) => Promise.resolve(file),
}));

async function signedIn(id: "dev-premium" | "dev-author"): Promise<Services> {
  const services = createMemoryServices(createDevAuthService(memoryStore()));
  await services.auth.signInAs({ id, email: `${id}@writenow.test`, label: id, tier: "USER" });
  return services;
}

const photo = () => new File([new Uint8Array([1, 2, 3])], "letter.png", { type: "image/png" });

describe("ImportPage", () => {
  it("tells a Free writer that import is part of Premium", async () => {
    renderWithServices(<ImportPage />, await signedIn("dev-author"), "/import");
    expect(
      await screen.findByRole("heading", { name: "Photo import is part of Premium" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See Premium" })).toHaveAttribute("href", "/pricing");
  });

  it("imports a photo, shows the confidence notice, and links to the letter", async () => {
    const services = await signedIn("dev-premium");
    const upload = vi.spyOn(services.uploads, "upload");
    renderWithServices(<ImportPage />, services, "/import");
    const button = await screen.findByRole("button", { name: "Import" });
    expect(button).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Title"), "From Grandma");
    await userEvent.upload(screen.getByLabelText("Photo of the letter"), photo());
    await userEvent.click(button);
    expect(
      await screen.findByRole("heading", { name: "Your letter is ready" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/91% confidence\. Read it through/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the letter" }).getAttribute("href")).toMatch(
      /^\/write\/memory-letter-/,
    );
    expect(upload).toHaveBeenCalledWith(expect.any(File), expect.any(Function), "IMPORT");
  });

  it("asks for a close read below 80% confidence, shows progress, and reports failures", async () => {
    const services = await signedIn("dev-premium");
    const upload = vi.fn<Services["uploads"]["upload"]>();
    services.uploads = { upload };
    let finish: (() => void) | undefined;
    upload.mockImplementationOnce((_file, onProgress) => {
      onProgress(0.5);
      return new Promise((resolve) => {
        finish = () => {
          resolve("u1");
        };
      });
    });
    const importPhoto = vi
      .spyOn(services.letters, "importPhoto")
      .mockRejectedValueOnce(new Error("We could not find any writing in this photo."));
    renderWithServices(<ImportPage />, services, "/import");
    await userEvent.upload(await screen.findByLabelText("Photo of the letter"), photo());
    await userEvent.click(screen.getByRole("button", { name: "Import" }));
    expect(
      await screen.findByRole("progressbar", { name: "Uploading the photo" }),
    ).toBeInTheDocument();
    finish?.();
    expect(
      await screen.findByText("We could not find any writing in this photo."),
    ).toBeInTheDocument();
    const letter = await services.letters.create({
      title: "x",
      fontFamily: "Caveat",
      content: { version: 1, blocks: [{ type: "paragraph", align: "LEFT", runs: [] }] },
    });
    importPhoto.mockResolvedValueOnce({ letter, confidence: 62.4 });
    upload.mockResolvedValueOnce("u2");
    await userEvent.click(screen.getByRole("button", { name: "Import" }));
    expect(
      await screen.findByText(/62% confidence, so some words may be wrong/),
    ).toBeInTheDocument();
  });

  it("shows the reading status once the photo is up", async () => {
    const services = await signedIn("dev-premium");
    vi.spyOn(services.letters, "importPhoto").mockReturnValue(new Promise(() => undefined));
    renderWithServices(<ImportPage />, services, "/import");
    await userEvent.upload(await screen.findByLabelText("Photo of the letter"), photo());
    await userEvent.click(screen.getByRole("button", { name: "Import" }));
    expect(
      await screen.findByText("Reading your letter. This takes a few seconds."),
    ).toBeInTheDocument();
  });

  it("waits for the session", () => {
    renderWithServices(
      <ImportPage />,
      createMemoryServices(createDevAuthService(memoryStore())),
      "/import",
    );
    expect(screen.getByText("Loading your account")).toBeInTheDocument();
  });
});
