import type { DevUser } from "../src/models/auth";

/**
 * The local sign-in picker's users, matching the backend's `demo` seed
 * (backend/src/local/seeds.ts): the id is the account's `sub`.
 */
export const DEV_USERS: DevUser[] = [
  { id: "dev-author", email: "author@writenow.test", label: "Avery, an author", tier: "USER" },
  {
    id: "dev-recipient",
    email: "recipient@writenow.test",
    label: "Riley, a recipient",
    tier: "USER",
  },
  { id: "dev-premium", email: "premium@writenow.test", label: "A Premium writer", tier: "USER" },
  { id: "dev-admin", email: "admin@writenow.test", label: "An admin", tier: "ADMIN" },
];
