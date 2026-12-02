/*
 * Route list for the health bundle. Import-free, because cdk/ imports it to build
 * the API routes. Routes only grow at the end (backend/README.md section 2).
 */
export const healthRoutes = [{ method: "GET", path: "/v1/health", minimumTier: "PUBLIC" }] as const;
