import { createContext, useContext } from "react";

/** What a page's top bar can ask of the workspace (docs/specs/10-web-experience.md section 2.4). */
export interface Workspace {
  /** Whether the sidebar shows as a rail of icons. */
  collapsed: boolean;
  toggleSidebar: () => void;
  /** Opens the sidebar as a drawer, below 1024 pixels wide. */
  openDrawer: () => void;
}

const NO_WORKSPACE: Workspace = {
  collapsed: false,
  toggleSidebar: () => undefined,
  openDrawer: () => undefined,
};

export const WorkspaceContext = createContext<Workspace>(NO_WORKSPACE);

export function useWorkspace(): Workspace {
  return useContext(WorkspaceContext);
}

/** The key under which the sidebar's collapsed state is kept. */
export const SIDEBAR_KEY = "writenow:sidebar";

/** The kept sidebar state, expanded unless the writer collapsed it. */
export function readCollapsed(storage: Pick<Storage, "getItem"> = window.localStorage): boolean {
  try {
    return storage.getItem(SIDEBAR_KEY) === "collapsed";
  } catch {
    return false;
  }
}
