import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContactForm } from "../../../../src/components/marketing/ContactForm";
import { FaqList } from "../../../../src/components/marketing/FaqList";
import { PricingTable } from "../../../../src/components/marketing/PricingTable";
import {
  StationeryGallery,
  categoryName,
} from "../../../../src/components/marketing/StationeryGallery";
import { StatsBand } from "../../../../src/components/marketing/StatsBand";
import {
  TypingLetter,
  prefersReducedMotion,
  truncateContent,
} from "../../../../src/components/marketing/TypingLetter";
import { EXAMPLE_LETTERS } from "../../../../src/content/exampleLetters";
import { FAQ } from "../../../../src/content/faq";
import { createMemoryContactService } from "../../../../src/services/memory/memoryCatalogService";
import { createPendingServices } from "../../../../src/services/pendingServices";
import { fakeServices, renderWithServices } from "../../support/render";

const letter = EXAMPLE_LETTERS[1];
if (letter === undefined) throw new Error("missing example");

describe("TypingLetter", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("truncates content to a character count, keeping every block", () => {
    const cut = truncateContent(letter.content, 12);
    expect(cut.blocks).toHaveLength(letter.content.blocks.length);
    const texts = JSON.stringify(cut);
    expect(texts).toContain("Ten years");
    expect(texts).toContain('"text":"Thr"');
    expect(
      JSON.stringify(
        truncateContent(
          { version: 1, blocks: [{ type: "image", attachmentId: "a", alt: "", size: "SMALL" }] },
          1,
        ),
      ),
    ).toContain("image");
  });

  it("types once, giving screen readers the whole letter from the start", () => {
    vi.useFakeTimers();
    renderWithServices(<TypingLetter letter={letter} interval={1} />, fakeServices());
    expect(screen.getByText(/Your terrible puns/)).toHaveClass("sr-only");
    for (let step = 0; step < 200; step += 1) {
      act(() => {
        vi.advanceTimersByTime(1);
      });
    }
    expect(screen.getByTestId("letter-page")).toHaveTextContent("Always, J");
  });

  it("shows the whole letter at once with reduced motion", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    expect(prefersReducedMotion()).toBe(true);
    renderWithServices(<TypingLetter letter={letter} />, fakeServices());
    expect(screen.getByTestId("letter-page")).toHaveTextContent("Always, J");
  });
});

describe("StatsBand", () => {
  it("shows totals when available and nothing otherwise", async () => {
    renderWithServices(<StatsBand />, fakeServices());
    /* The totals count up over 1.4 seconds before they settle. */
    expect(await screen.findByText("1,280", {}, { timeout: 4000 })).toBeInTheDocument();
    const failing = fakeServices({
      catalog: {
        stationery: () => Promise.reject(new Error("x")),
        stats: () => Promise.reject(new Error("x")),
        fonts: () => Promise.reject(new Error("x")),
      },
    });
    const { container } = renderWithServices(<StatsBand />, failing);
    await act(async () => {
      await Promise.resolve();
    });
    expect(container).toBeEmptyDOMElement();
  });
});

describe("PricingTable and FaqList", () => {
  it("list Free and Premium and the questions as disclosures", async () => {
    renderWithServices(
      <>
        <PricingTable />
        <FaqList questions={FAQ} />
      </>,
      fakeServices(),
    );
    const table = screen.getByRole("table", { name: "What Free and Premium include" });
    expect(
      within(table).getByRole("rowheader", { name: "Premium stationery" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request Premium access" })).toHaveAttribute(
      "href",
      "/contact?topic=premium",
    );
    await userEvent.click(screen.getByText("How do sealed letters work?"));
    expect(screen.getByText(/eight-character code/)).toBeVisible();
  });
});

describe("ContactForm", () => {
  it("validates, sends, and confirms on the page", async () => {
    const contact = createMemoryContactService();
    renderWithServices(<ContactForm topic="premium" />, fakeServices({ contact }));
    expect(screen.getByLabelText("Message")).toHaveValue("I would like to request Premium access.");
    await userEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter your name");
    await userEvent.type(screen.getByLabelText("Name"), "Ada");
    await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Thank you");
    expect(contact.sent[0]).toMatchObject({
      name: "Ada",
      message: "I would like to request Premium access.",
      website: "",
    });
  });

  it("reports a failed send", async () => {
    const contact = { send: () => Promise.reject(new Error("down")) };
    renderWithServices(<ContactForm topic={null} />, fakeServices({ contact }));
    expect(screen.getByLabelText("Message")).toHaveValue("");
    await userEvent.type(screen.getByLabelText("Name"), "Ada");
    await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
    await userEvent.type(screen.getByLabelText("Message"), "Hello");
    await userEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be sent");
  });
});

describe("StationeryGallery", () => {
  it("names categories", () => {
    expect(categoryName("valentines-2022")).toBe("Valentines 2022");
  });

  it("shows one collection from its chip, and every collection again from All", async () => {
    renderWithServices(<StationeryGallery />, fakeServices());
    const spring = await screen.findByRole("button", { name: "Spring 2022" });
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(spring);
    expect(spring).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "Spring 2022" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Alphabet" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(await screen.findByRole("heading", { name: "Alphabet" })).toBeInTheDocument();
  });

  it("lists designs by category, filters by name, and links each to a new letter", async () => {
    renderWithServices(<StationeryGallery />, fakeServices());
    expect(await screen.findByRole("heading", { name: "Spring 2022" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Basic blue" })).toHaveAttribute(
      "href",
      "/write?stationery=spring-2022%2Fbasic-blue.png",
    );
    expect(screen.getByRole("link", { name: /Twig crest green/ })).toHaveTextContent("Premium");
    await userEvent.type(screen.getByLabelText("Search stationery"), "letter");
    expect(screen.queryByRole("heading", { name: "Spring 2022" })).toBeNull();
    expect(screen.getAllByRole("link", { name: /Letter/ })).toHaveLength(2);
    await userEvent.type(screen.getByLabelText("Search stationery"), "zzz");
    expect(screen.getByRole("status")).toHaveTextContent("No stationery matches");
  });

  it("shows skeletons while loading and an error with retry", async () => {
    const { unmount } = renderWithServices(<StationeryGallery />, createPendingServices());
    expect(screen.getAllByTestId("skeleton")).toHaveLength(4);
    unmount();
    let calls = 0;
    const catalog = {
      stationery: () => {
        calls += 1;
        return Promise.reject(new Error("down"));
      },
      stats: () => Promise.reject(new Error("down")),
      fonts: () => Promise.reject(new Error("down")),
    };
    renderWithServices(<StationeryGallery />, fakeServices({ catalog }));
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(calls).toBeGreaterThanOrEqual(2);
  });
});
