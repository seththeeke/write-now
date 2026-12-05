/*
 * Route list for the public bundle. Import-free, because cdk/ imports it to build
 * the API routes. Routes only grow at the end (backend/README.md section 2).
 */
export const publicRoutes = [
  { method: "GET", path: "/v1/stationery", minimumTier: "PUBLIC" },
  { method: "GET", path: "/v1/fonts", minimumTier: "PUBLIC" },
  { method: "GET", path: "/v1/public/letters/{id}", minimumTier: "PUBLIC" },
  { method: "GET", path: "/v1/stats", minimumTier: "PUBLIC" },
  { method: "POST", path: "/v1/contact", minimumTier: "PUBLIC" },
] as const;
