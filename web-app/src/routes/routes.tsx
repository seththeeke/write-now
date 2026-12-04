import type { ReactNode } from "react";
import type { RouteObject } from "react-router";
import { AppShell } from "../components/layout/AppShell";
import { GalleryPage } from "../pages/GalleryPage";
import { HealthPage } from "../pages/HealthPage";
import { HomePage } from "../pages/marketing/HomePage";
import {
  ContactPage,
  FaqPage,
  HowItWorksPage,
  PricingPage,
  PrivacyPage,
  StationeryPage,
  SupportPage,
  TermsPage,
} from "../pages/marketing/InnerPages";

/** Sign out before authentication exists: there is no session to end (leg WEB-4 replaces it). */
export function signOutBeforeAuth(): void {
  return undefined;
}

/** The layout every page shares; the session arrives with authentication (leg WEB-4). */
function Layout(): ReactNode {
  return <AppShell session={null} onSignOut={signOutBeforeAuth} />;
}

/** Development-only pages, which Vite removes from production builds. */
export const developmentRoutes = (development: boolean): RouteObject[] =>
  development ? [{ path: "/gallery", element: <GalleryPage /> }] : [];

/** The marketing pages, each prerendered at build time (docs/specs/04-web-app.md section 2.1). */
export const marketingRoutes: RouteObject[] = [
  { path: "/", element: <HomePage /> },
  { path: "/how-it-works", element: <HowItWorksPage /> },
  { path: "/pricing", element: <PricingPage /> },
  { path: "/stationery", element: <StationeryPage /> },
  { path: "/faq", element: <FaqPage /> },
  { path: "/contact", element: <ContactPage /> },
  { path: "/support", element: <SupportPage /> },
  { path: "/privacy", element: <PrivacyPage /> },
  { path: "/terms", element: <TermsPage /> },
];

/** The route table. Guards per access tier arrive with authentication (leg WEB-4). */
export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      ...marketingRoutes,
      { path: "/health", element: <HealthPage /> },
      ...developmentRoutes(import.meta.env.DEV),
    ],
  },
];
