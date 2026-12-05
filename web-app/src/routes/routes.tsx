import type { ReactNode } from "react";
import { useNavigate, type RouteObject } from "react-router";
import { AppShell } from "../components/layout/AppShell";
import { useAuthActions, useSession } from "../hooks/useSession";
import { EditorPage } from "../pages/app/EditorPage";
import { InboxPage } from "../pages/app/InboxPage";
import { LibraryPage } from "../pages/app/LibraryPage";
import { AccountPage } from "../pages/app/AccountPage";
import { ImportPage } from "../pages/app/ImportPage";
import { ScheduledPage } from "../pages/app/ScheduledPage";
import {
  ForgotPasswordPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from "../pages/auth/RecoveryPages";
import { SignInPage } from "../pages/auth/SignInPage";
import { SignUpPage } from "../pages/auth/SignUpPage";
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
import { LetterPage } from "../pages/letters/LetterPage";
import { PublicLetterPage } from "../pages/letters/PublicLetterPage";
import { legacyRedirects } from "./legacyRedirects";
import { RequireUser } from "./RequireUser";
import { WorkspaceShell } from "../components/workspace/WorkspaceShell";

/** The layout every page shares, with the signed-in user's navigation when there is one. */
export function Layout(): ReactNode {
  const session = useSession();
  const { signOut } = useAuthActions();
  const navigate = useNavigate();
  return (
    <AppShell
      session={session.shell}
      onSignOut={() => {
        signOut.mutate(undefined, { onSuccess: () => void navigate("/") });
      }}
    />
  );
}

/**
 * The workspace around every signed-in page (docs/specs/10-web-experience.md
 * section 2.4); `RequireUser` above it has already found the session.
 */
export function WorkspaceLayout(): ReactNode {
  const session = useSession();
  const { signOut } = useAuthActions();
  const navigate = useNavigate();
  if (session.shell === null) return null;
  return (
    <WorkspaceShell
      session={session.shell}
      onSignOut={() => {
        signOut.mutate(undefined, { onSuccess: () => void navigate("/") });
      }}
    />
  );
}

/** Sign-in pages (docs/specs/04-web-app.md section 2.3). */
export const authRoutes: RouteObject[] = [
  { path: "/signin", element: <SignInPage /> },
  { path: "/signup", element: <SignUpPage /> },
  { path: "/verify-email", element: <VerifyEmailPage /> },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/reset-password", element: <ResetPasswordPage /> },
];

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

/** The route table: public pages, sign-in pages, and signed-in pages behind `RequireUser`. */
export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      ...marketingRoutes,
      ...authRoutes,
      ...legacyRedirects,
      { path: "/view/:id", element: <PublicLetterPage /> },
      { path: "/health", element: <HealthPage /> },
      ...developmentRoutes(import.meta.env.DEV),
    ],
  },
  {
    element: <RequireUser />,
    children: [
      {
        element: <WorkspaceLayout />,
        children: [
          { path: "/library", element: <LibraryPage /> },
          { path: "/inbox", element: <InboxPage /> },
          { path: "/scheduled", element: <ScheduledPage /> },
          { path: "/account", element: <AccountPage /> },
          { path: "/import", element: <ImportPage /> },
          { path: "/write", element: <EditorPage /> },
          { path: "/write/:id", element: <EditorPage /> },
          { path: "/letters/:id", element: <LetterPage /> },
        ],
      },
    ],
  },
];
