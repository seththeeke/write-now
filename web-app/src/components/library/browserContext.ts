import { createContext, useContext, type DragEvent, type MouseEvent } from "react";
import type { Selection } from "../../hooks/useSelection";
import type { Folder, LetterSummary, ScheduledShare } from "../../models/library";

/** The drag type a letter carries onto a sidebar folder: the ids of the letters dragged, as JSON. */
export const LETTERS_DRAG = "application/x-writenow-letters";

/** The letters a drop carries, or none when the drag holds something else. */
export function draggedLetters(transfer: Pick<DataTransfer, "getData">): string[] {
  try {
    const ids: unknown = JSON.parse(transfer.getData(LETTERS_DRAG));
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** What every letter in the library browser shares: the selection, the search and the actions. */
export interface Browser {
  selection: Selection;
  terms: readonly string[];
  folders: readonly Folder[];
  pending: ReadonlyMap<string, ScheduledShare>;
  sortKey: "edited" | "created" | "title";
  renaming: string | null;
  open: (id: string, share?: boolean) => void;
  startRename: (id: string) => void;
  finishRename: (letter: LetterSummary, title: string | null) => void;
  requestMove: (ids: readonly string[]) => void;
  requestDelete: (ids: readonly string[]) => void;
}

export const BrowserContext = createContext<Browser | null>(null);

export function useBrowser(): Browser {
  const browser = useContext(BrowserContext);
  if (browser === null) throw new Error("A letter must render inside the library browser.");
  return browser;
}

export const letterTitle = (letter: Pick<LetterSummary, "title">): string =>
  letter.title.length > 0 ? letter.title : "Untitled letter";

export interface LetterHandlers {
  onClick: (event: MouseEvent) => void;
  onDragStart: (event: DragEvent) => void;
  onContextMenu: (event: MouseEvent<HTMLElement>) => void;
}

/**
 * How a letter answers the pointer (docs/specs/10-web-experience.md section 2.5 rule 4):
 * a click selects, Shift and Ctrl or Cmd extend it, a double click opens, and a
 * keyboard or assistive activation, which carries no click count, opens.
 */
export function letterHandlers(browser: Browser, id: string): LetterHandlers {
  return {
    onClick: (event: MouseEvent) => {
      if (event.detail === 0) return;
      event.preventDefault();
      if (event.detail >= 2) {
        browser.open(id);
        return;
      }
      browser.selection.pick(id, {
        shift: event.shiftKey,
        toggle: event.ctrlKey || event.metaKey,
      });
    },
    onDragStart: (event: DragEvent) => {
      const ids = browser.selection.has(id) ? [...browser.selection.ids] : [id];
      if (!browser.selection.has(id)) browser.selection.only(id);
      event.dataTransfer.setData(LETTERS_DRAG, JSON.stringify(ids));
      event.dataTransfer.effectAllowed = "move";
    },
    /* Right-click opens the letter's own menu from its "More" button. */
    onContextMenu: (event: MouseEvent<HTMLElement>) => {
      const more = event.currentTarget.querySelector<HTMLButtonElement>("[aria-haspopup='menu']");
      if (more === null) return;
      event.preventDefault();
      if (!browser.selection.has(id)) browser.selection.only(id);
      more.click();
    },
  };
}
