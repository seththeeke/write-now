/*
 * Route list for the accounts bundle. Import-free, because cdk/ imports it to build
 * the API routes. Routes only grow at the end (backend/README.md section 2).
 */
export const accountsRoutes = [
  { method: "GET", path: "/v1/me", minimumTier: "USER" },
  { method: "PATCH", path: "/v1/me", minimumTier: "USER" },
  { method: "DELETE", path: "/v1/me", minimumTier: "USER" },
] as const;
