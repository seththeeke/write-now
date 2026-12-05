import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import userEvent from "@testing-library/user-event";
import { PageTop } from "../../../src/components/workspace/PageTop";
import {
  developmentRoutes,
  marketingRoutes,
  routes,
  WorkspaceLayout,
} from "../../../src/routes/routes";
import { createDevAuthService, memoryStore } from "../../../src/services/dev/devAuthService";
import { createMemoryServices } from "../../../src/services/memory/createMemoryServices";
import { PRERENDERED_PATHS } from "../../../src/routes/pageMeta";
import { ServicesProvider } from "../../../src/services/ServicesContext";
import { fakeServices } from "../support/render";

describe("route table", () => {
  it("puts public pages in the site layout and signed-in pages in the workspace", () => {
    expect(routes).toHaveLength(2);
    expect(routes[1]?.children?.[0]?.children?.map((route) => route.path)).toEqual([
      "/library",
      "/inbox",
      "/scheduled",
      "/account",
      "/import",
      "/write",
      "/write/:id",
      "/letters/:id",
    ]);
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

  it("renders signed-in pages in the workspace, and signs out to the home page", async () => {
    const services = createMemoryServices(createDevAuthService(memoryStore()));
    await services.auth.signInAs({
      id: "dev-author",
      email: "dev-author@writenow.test",
      label: "Author",
      tier: "USER",
    });
    const router = createMemoryRouter(routes, { initialEntries: ["/library"] });
    render(
      <ServicesProvider services={services}>
        <QueryClientProvider client={new QueryClient()}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ServicesProvider>,
    );
    const sidebar = await screen.findByRole("complementary", { name: "Sidebar" });
    await userEvent.click(within(sidebar).getByRole("button", { name: /^Account menu for / }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/");
    });
  });

  it("draws no workspace without a session, and a top bar outside one does nothing", async () => {
    const { container } = render(
      <ServicesProvider services={fakeServices()}>
        <QueryClientProvider client={new QueryClient()}>
          <RouterProvider
            router={createMemoryRouter(
              [
                {
                  path: "/",
                  element: (
                    <>
                      <WorkspaceLayout />
                      <PageTop title="Alone" />
                    </>
                  ),
                },
              ],
              { initialEntries: ["/"] },
            )}
          />
        </QueryClientProvider>
      </ServicesProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Alone" })).toBeInTheDocument();
    expect(container.querySelector("aside")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Open sidebar" }));
    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeInTheDocument();
  });
});
