import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HomePage } from "../../../../src/pages/marketing/HomePage";
import {
  ContactPage,
  FaqPage,
  HowItWorksPage,
  PricingPage,
  PrivacyPage,
  StationeryPage,
  SupportPage,
  TermsPage,
} from "../../../../src/pages/marketing/InnerPages";
import { fakeServices, renderWithServices } from "../../support/render";

describe("marketing pages", () => {
  it("home shows the hero, examples, steps, share modes, import, stats, pricing and FAQ excerpt", async () => {
    renderWithServices(<HomePage />, fakeServices());
    expect(
      screen.getByRole("heading", { level: 1, name: "Write a letter worth keeping" }),
    ).toBeInTheDocument();
    for (const link of screen.getAllByRole("link", { name: "Start writing" })) {
      expect(link).toHaveAttribute("href", "/signup");
    }
    for (const name of [
      "Letters people keep",
      "How it works",
      "Share it your way",
      "Copy text from a photo of a paper letter",
      "Free to write",
      "Questions",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(await screen.findByText("Letters written")).toBeInTheDocument();
    expect(document.title).toBe("WriteNow: write a letter worth keeping");
  });

  it.each([
    [HowItWorksPage, "How it works", "How WriteNow works"],
    [PricingPage, "Pricing", "WriteNow pricing: Free and Premium"],
    [StationeryPage, "Stationery", "WriteNow stationery"],
    [FaqPage, "Questions", "WriteNow questions and answers"],
    [ContactPage, "Contact", "Contact WriteNow"],
    [SupportPage, "Support", "WriteNow support"],
    [PrivacyPage, "Privacy", "WriteNow privacy policy"],
    [TermsPage, "Terms of use", "WriteNow terms of use"],
  ])("%o has its heading and title", (Page, heading, title) => {
    renderWithServices(<Page />, fakeServices(), "/contact?topic=premium");
    expect(screen.getByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
    expect(document.title).toBe(title);
  });

  it("terms reject objectionable content and abusive users", () => {
    renderWithServices(<TermsPage />, fakeServices());
    expect(
      screen.getByText(/does not tolerate objectionable content or abusive users/),
    ).toBeInTheDocument();
    expect(screen.getByText("Effective December 1, 2026.")).toBeInTheDocument();
  });
});
