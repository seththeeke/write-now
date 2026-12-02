import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { createBrowserRouter, RouterProvider, type RouteObject } from "react-router";
import { routes } from "./routes/routes";
import { ServicesProvider } from "./services/ServicesContext";
import type { Services } from "./services/types";

export function App(props: { services: Services; routeTable?: RouteObject[] }): ReactNode {
  const [queryClient] = useState(() => new QueryClient());
  const [router] = useState(() => createBrowserRouter(props.routeTable ?? routes));
  return (
    <ServicesProvider services={props.services}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ServicesProvider>
  );
}
