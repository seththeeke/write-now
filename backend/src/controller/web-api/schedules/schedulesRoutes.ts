/*
 * Route list for the schedules bundle. Import-free, because cdk/ imports it to
 * build the API routes. Routes only grow at the end (backend/README.md section 2).
 */
export const schedulesRoutes = [
  { method: "POST", path: "/v1/letters/{id}/schedule", minimumTier: "USER" },
  { method: "GET", path: "/v1/scheduled-shares", minimumTier: "USER" },
  { method: "DELETE", path: "/v1/scheduled-shares/{letterId}", minimumTier: "USER" },
] as const;
