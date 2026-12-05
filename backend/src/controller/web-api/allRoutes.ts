import { accountsRoutes } from "./accounts/accountsRoutes";
import { healthRoutes } from "./health/healthRoutes";
import { lettersRoutes } from "./letters/lettersRoutes";
import { publicRoutes } from "./public/publicRoutes";
import { safetyRoutes } from "./safety/safetyRoutes";
import { schedulesRoutes } from "./schedules/schedulesRoutes";
import type { Route } from "./shared/route";

/** Every bundle's route list, by bundle name, for the local server and route coverage. */
export const allRoutes: Readonly<Record<string, readonly Route[]>> = {
  health: healthRoutes,
  accounts: accountsRoutes,
  public: publicRoutes,
  letters: lettersRoutes,
  safety: safetyRoutes,
  schedules: schedulesRoutes,
};
