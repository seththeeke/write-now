import type { RouteObject } from "react-router";
import { HealthPage } from "../pages/HealthPage";
import { HomePage } from "../pages/HomePage";

/** The route table. Guards per access tier arrive with authentication (leg WEB-4). */
export const routes: RouteObject[] = [
  { path: "/", element: <HomePage /> },
  { path: "/health", element: <HealthPage /> },
];
