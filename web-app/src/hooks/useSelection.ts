import { useCallback, useState } from "react";

/** Which keys were held when a letter was picked. */
export interface PickKeys {
  shift: boolean;
  toggle: boolean;
}

export interface SelectionState {
  ids: ReadonlySet<string>;
  /** The letter a Shift pick extends from. */
  anchor: string | null;
}

export const EMPTY_SELECTION: SelectionState = { ids: new Set(), anchor: null };

/**
 * The next selection after a pick (docs/specs/10-web-experience.md section 2.5 rule 4):
 * a plain pick selects one letter, Ctrl or Cmd toggles one, and Shift selects the
 * range from the anchor in the order the letters are shown.
 */
export function pick(
  state: SelectionState,
  id: string,
  keys: PickKeys,
  order: readonly string[],
): SelectionState {
  if (keys.shift && state.anchor !== null && order.includes(state.anchor)) {
    const from = order.indexOf(state.anchor);
    const to = order.indexOf(id);
    const range = order.slice(Math.min(from, to), Math.max(from, to) + 1);
    return { ids: new Set([...(keys.toggle ? state.ids : []), ...range]), anchor: state.anchor };
  }
  if (keys.toggle) {
    const ids = new Set(state.ids);
    if (ids.has(id)) ids.delete(id);
    else ids.add(id);
    return { ids, anchor: id };
  }
  return { ids: new Set([id]), anchor: id };
}

export interface Selection {
  ids: ReadonlySet<string>;
  has: (id: string) => boolean;
  pick: (id: string, keys: PickKeys) => void;
  /** Adds or removes one letter, as its checkbox does. */
  toggle: (id: string) => void;
  selectAll: () => void;
  clear: () => void;
  /** Makes the selection exactly these letters, as a drag of an unselected letter does. */
  only: (id: string) => void;
}

/** The selection over the letters shown, in their shown order; letters no longer shown drop out. */
export function useSelection(order: readonly string[]): Selection {
  const [state, setState] = useState<SelectionState>(EMPTY_SELECTION);
  const shown = new Set(order);
  const ids = new Set([...state.ids].filter((id) => shown.has(id)));
  const clear = useCallback(() => {
    setState(EMPTY_SELECTION);
  }, []);
  return {
    ids,
    has: (id) => ids.has(id),
    pick: (id, keys) => {
      setState((current) => pick(current, id, keys, order));
    },
    toggle: (id) => {
      setState((current) => pick(current, id, { shift: false, toggle: true }, order));
    },
    selectAll: () => {
      setState({ ids: new Set(order), anchor: order[0] ?? null });
    },
    clear,
    only: (id) => {
      setState({ ids: new Set([id]), anchor: id });
    },
  };
}
