import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { developmentRoutes, marketingRoutes, routes } from "../../../src/routes/routes";
import { PRERENDERED_PATHS } from "../../../src/routes/pageMeta";
import { ServicesProvider } from "../../../src/services/ServicesContext";
import { fakeServices } from "../support/render";

describe("route table", () => {
  it("puts every page in the shared layout, with the gallery in development builds", () => {
    expect(routes).toHaveLength(1);
    expect(routes[0]?.children?.map((route) => route.path)).toEqual([
      ...PRERENDERED_PATHS,
      "/signin",
      "/signup",
      "/verify-email",
      "/forgot-password",
      "/reset-password",
      "/edit/:id",
      "/share/:id",
      "/profile",
      "/profile/letters",
      "/profile/inbox",
      "/profile/scheduled-shares",
      "/profile/stationery",
      "/view/:id",
      undefined,
      "/health",
      "/gallery",
    ]);
    expect(marketingRoutes.map((route) => route.path)).toEqual(PRERENDERED_PATHS);
  });

  it("leaves the gallery out of production builds", () => {
    expect(developmentRoutes(false)).toEqual([]);
    expect(developmentRoutes(true).map((route) => route.path)).toEqual(["/gallery"]);
  });

  it("renders pages inside the shell, signed out", async () => {
    render(
      <ServicesProvider services={fakeServices()}>
        <QueryClientProvider client={new QueryClient()}>
          <RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/pricing"] })} />
        </QueryClientProvider>
      </ServicesProvider>,
    );
    expect(await screen.findByRole("link", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Pricing" })).toBeInTheDocument();
  });
});
