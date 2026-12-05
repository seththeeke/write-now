/*
 * Route list for the letters bundle. Import-free, because cdk/ imports it to build
 * the API routes. Routes only grow at the end (backend/README.md section 2).
 */
export const lettersRoutes = [
  { method: "GET", path: "/v1/letters", minimumTier: "USER" },
  { method: "POST", path: "/v1/letters", minimumTier: "USER" },
  { method: "GET", path: "/v1/letters/{id}", minimumTier: "USER" },
  { method: "PATCH", path: "/v1/letters/{id}", minimumTier: "USER" },
  { method: "DELETE", path: "/v1/letters/{id}", minimumTier: "USER" },
  { method: "POST", path: "/v1/uploads", minimumTier: "USER" },
  { method: "POST", path: "/v1/letters/{id}/share", minimumTier: "USER" },
  { method: "GET", path: "/v1/inbox", minimumTier: "USER" },
  { method: "POST", path: "/v1/inbox/unlock", minimumTier: "USER" },
  { method: "GET", path: "/v1/folders", minimumTier: "USER" },
  { method: "POST", path: "/v1/folders", minimumTier: "USER" },
  { method: "PATCH", path: "/v1/folders/{id}", minimumTier: "USER" },
  { method: "DELETE", path: "/v1/folders/{id}", minimumTier: "USER" },
  { method: "POST", path: "/v1/letters/import", minimumTier: "USER" },
] as const;
