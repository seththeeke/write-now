import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cx, FOCUS_RING, TARGET } from "./classes";

export interface Tab {
  id: string;
  label: string;
  panel: ReactNode;
}

export interface TabsProps {
  label: string;
  tabs: Tab[];
  selected: string;
  onSelect: (id: string) => void;
}

/** A tab list with arrow, Home and End keys, and one panel for the selected tab. */
export function Tabs({ label, tabs, selected, onSelect }: TabsProps): ReactNode {
  const base = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(
    0,
    tabs.findIndex((tab) => tab.id === selected),
  );
  const move = (event: KeyboardEvent): void => {
    const last = tabs.length - 1;
    const next =
      event.key === "ArrowRight"
        ? (index + 1) % tabs.length
        : event.key === "ArrowLeft"
          ? (index - 1 + tabs.length) % tabs.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : undefined;
    if (next === undefined) return;
    event.preventDefault();
    const tab = tabs[next];
    if (tab === undefined) return;
    onSelect(tab.id);
    buttons.current[next]?.focus();
  };
  const current = tabs[index];
  return (
    <div>
      <div role="tablist" aria-label={label} className="flex gap-1 rounded-full bg-blush p-1">
        {tabs.map((tab, position) => (
          <button
            key={tab.id}
            ref={(element) => {
              buttons.current[position] = element;
            }}
            type="button"
            role="tab"
            id={`${base}-tab-${tab.id}`}
            aria-selected={position === index}
            aria-controls={`${base}-panel`}
            tabIndex={position === index ? 0 : -1}
            onClick={() => {
              onSelect(tab.id);
            }}
            onKeyDown={move}
            className={cx(
              "rounded-full px-4 font-semibold transition-colors motion-reduce:transition-none",
              position === index
                ? "bg-white text-primary-strong shadow-soft"
                : "text-muted hover:text-ink",
              TARGET,
              FOCUS_RING,
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {current === undefined ? null : (
        <div
          role="tabpanel"
          id={`${base}-panel`}
          aria-labelledby={`${base}-tab-${current.id}`}
          className="pt-4"
        >
          {current.panel}
        </div>
      )}
    </div>
  );
}
