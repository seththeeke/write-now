import { act, screen } from "@testing-library/react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfigError } from "../../src/config";
import { start } from "../../src/main";

describe("start", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    window.history.pushState({}, "", "/");
  });

  function root() {
    const container = document.createElement("div");
    document.body.append(container);
    return createRoot(container);
  }

  it("renders the app once the config loads", async () => {
    window.history.pushState({}, "", "/health");
    await act(() =>
      start(root(), () =>
        Promise.resolve({ stage: "LOCAL", apiUrl: "http://localhost:4000", auth: { mode: "dev" } }),
      ),
    );
    expect(await screen.findByTestId("health-status")).toHaveTextContent("OK");
  });

  it("renders the config error page with the config problem", async () => {
    await act(() =>
      start(root(), () => Promise.reject(new ConfigError("/config.json returned 404."))),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("/config.json returned 404.");
  });

  it("hides unexpected errors behind a general message", async () => {
    await act(() => start(root(), () => Promise.reject(new Error("TypeError deep inside"))));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The app configuration could not be loaded.",
    );
  });

  it("starts itself when the page has a root element", async () => {
    vi.resetModules();
    const container = document.createElement("div");
    container.id = "root";
    document.body.append(container);
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("", { status: 404 }));
    await act(async () => {
      await import("../../src/main");
    });
    await vi.waitFor(() => {
      expect(container).toHaveTextContent("WriteNow could not start");
    });
    fetchSpy.mockRestore();
  });
});
