import type { ReactNode } from "react";
import { Navigate, useParams, type RouteObject } from "react-router";

/** Sends a legacy address to its new page, keeping the letter id (docs/specs/04-web-app.md section 2.9 rule 5). */
function ToLetter({ to }: { to: (id: string) => string }): ReactNode {
  const { id = "" } = useParams();
  return <Navigate to={to(encodeURIComponent(id))} replace />;
}

/** Every legacy path the old app linked to, in emails and bookmarks. */
export const legacyRedirects: RouteObject[] = [
  { path: "/edit/:id", element: <ToLetter to={(id) => `/write/${id}`} /> },
  { path: "/share/:id", element: <ToLetter to={(id) => `/write/${id}?share=1`} /> },
  { path: "/profile", element: <Navigate to="/library" replace /> },
  { path: "/profile/letters", element: <Navigate to="/library" replace /> },
  { path: "/profile/inbox", element: <Navigate to="/inbox" replace /> },
  { path: "/profile/scheduled-shares", element: <Navigate to="/scheduled" replace /> },
  { path: "/profile/stationery", element: <Navigate to="/stationery" replace /> },
];
