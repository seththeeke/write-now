import { vi } from "vitest";
import { LibraryPage } from "../../../src/pages/app/LibraryPage";
import { createDevAuthService, memoryStore } from "../../../src/services/dev/devAuthService";
import { createMemoryServices } from "../../../src/services/memory/createMemoryServices";
import type { Services } from "../../../src/services/types";
import { WorkspaceShell } from "../../../src/components/workspace/WorkspaceShell";
import { renderRoutes } from "./render";

export async function signedIn(id: "dev-author" | "dev-recipient"): Promise<Services> {
  const services = createMemoryServices(createDevAuthService(memoryStore()));
  await services.auth.signInAs({ id, email: `${id}@writenow.test`, label: id, tier: "USER" });
  return services;
}

export const failing = (): Promise<never> => Promise.reject(new Error("offline"));

/** The library inside the workspace, where the sidebar holds the folders and toasts show. */
export function inWorkspace(
  services: Services,
  path = "/library",
): ReturnType<typeof renderRoutes> {
  return renderRoutes(
    [
      {
        element: (
          <WorkspaceShell
            session={{ displayName: "Avery", isAdmin: false, unreadCount: 0 }}
            onSignOut={vi.fn()}
          />
        ),
        children: [
          { path: "/library", element: <LibraryPage /> },
          { path: "/write/:id", element: <p>Editor</p> },
        ],
      },
    ],
    path,
    services,
  );
}
