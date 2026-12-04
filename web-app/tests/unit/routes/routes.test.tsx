import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { developmentRoutes, routes, signOutBeforeAuth } from "../../../src/routes/routes";

describe("route table", () => {
  it("puts every page in the shared layout, with the gallery in development builds", () => {
    expect(routes).toHaveLength(1);
    expect(routes[0]?.children?.map((route) => route.path)).toEqual(["/", "/health", "/gallery"]);
  });

  it("leaves the gallery out of production builds", () => {
    expect(developmentRoutes(false)).toEqual([]);
    expect(developmentRoutes(true).map((route) => route.path)).toEqual(["/gallery"]);
  });

  it("renders pages inside the shell, signed out", () => {
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/"] })} />);
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(signOutBeforeAuth).not.toThrow();
  });
});
