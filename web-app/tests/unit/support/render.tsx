import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import type { ReactNode } from "react";
import { createMemoryRouter, MemoryRouter, RouterProvider, type RouteObject } from "react-router";
import { ServicesProvider } from "../../../src/services/ServicesContext";
import { createMemoryServices } from "../../../src/services/memory/createMemoryServices";
import type { Services } from "../../../src/services/types";

/** Renders UI with services, a fresh query client and a router, as the app does. */
export function renderWithServices(ui: ReactNode, services: Services, path = "/"): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ServicesProvider services={services}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
      </QueryClientProvider>
    </ServicesProvider>,
  );
}

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** Memory services with any of them replaced, for tests that fake one service. */
export function fakeServices(overrides: Partial<Services> = {}): Services {
  return { ...createMemoryServices(), ...overrides };
}

/** Renders a route table at `path` with services, returning the router to inspect navigation. */
export function renderRoutes(
  table: RouteObject[],
  path: string,
  services: Services,
): RenderResult & { router: ReturnType<typeof createMemoryRouter>; client: QueryClient } {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(table, { initialEntries: [path] });
  const result = render(
    <ServicesProvider services={services}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ServicesProvider>,
  );
  return { router, client, ...result };
}
