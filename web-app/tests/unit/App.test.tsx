import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../../src/App";
import { createMemoryServices } from "../../src/services/memory/createMemoryServices";

describe("App", () => {
  afterEach(() => {
    window.history.pushState({}, "", "/");
  });

  it("renders the route for the current URL", async () => {
    window.history.pushState({}, "", "/health");
    render(<App services={createMemoryServices()} />);
    expect(await screen.findByTestId("health-stage")).toHaveTextContent("LOCAL");
  });

  it("accepts a custom route table", () => {
    render(
      <App
        services={createMemoryServices()}
        routeTable={[{ path: "/", element: <p>custom</p> }]}
      />,
    );
    expect(screen.getByText("custom")).toBeInTheDocument();
  });
});
