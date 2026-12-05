/*
 * Route list for the safety bundle. Import-free, because cdk/ imports it to build
 * the API routes. Routes only grow at the end (backend/README.md section 2).
 */
export const safetyRoutes = [
  { method: "GET", path: "/v1/blocks", minimumTier: "USER" },
  { method: "POST", path: "/v1/blocks", minimumTier: "USER" },
  { method: "DELETE", path: "/v1/blocks/{accountId}", minimumTier: "USER" },
  { method: "POST", path: "/v1/reports", minimumTier: "USER" },
] as const;
