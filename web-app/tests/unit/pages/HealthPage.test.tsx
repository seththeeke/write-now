import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HealthPage } from "../../../src/pages/HealthPage";
import type { Services } from "../../../src/services/types";
import { fakeServices, renderWithServices } from "../support/render";

describe("HealthPage", () => {
  it("shows a status message, then the status and stage", async () => {
    const services: Services = fakeServices({
      health: { check: () => Promise.resolve({ status: "OK", stage: "TEST" }) },
    });
    renderWithServices(<HealthPage />, services);
    expect(screen.getByRole("status")).toHaveTextContent("Checking the API...");
    expect(await screen.findByTestId("health-status")).toHaveTextContent("OK");
    expect(screen.getByTestId("health-stage")).toHaveTextContent("TEST");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("WriteNow health");
  });

  it("shows an alert when the API does not answer", async () => {
    const services: Services = fakeServices({
      health: { check: () => Promise.reject(new Error("Network error")) },
    });
    renderWithServices(<HealthPage />, services);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The API is not answering: Network error",
    );
  });
});
