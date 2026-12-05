import { useEffect, useState } from "react";
import { EDITOR_EVENTS } from "../components/editor/commands";

/**
 * Distraction-free mode (Ctrl+Shift+F, docs/specs/04-web-app.md section 2.5 rule
 * 6), which hides the site's chrome, and the shortcut help and font shortcuts the
 * editor raises.
 */
export function useEditorChrome(fontSelect: HTMLSelectElement | null): {
  focusMode: boolean;
  setFocusMode: (update: (on: boolean) => boolean) => void;
  help: boolean;
  setHelp: (open: boolean) => void;
} {
  const [focusMode, setFocusMode] = useState(false);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const toggle = (event: KeyboardEvent): void => {
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "f") {
        event.preventDefault();
        setFocusMode((on) => !on);
      }
    };
    const openHelp = (): void => {
      setHelp(true);
    };
    const focusFont = (): void => {
      fontSelect?.focus();
    };
    window.addEventListener("keydown", toggle);
    document.addEventListener(EDITOR_EVENTS.help, openHelp);
    document.addEventListener(EDITOR_EVENTS.focusFont, focusFont);
    return () => {
      window.removeEventListener("keydown", toggle);
      document.removeEventListener(EDITOR_EVENTS.help, openHelp);
      document.removeEventListener(EDITOR_EVENTS.focusFont, focusFont);
    };
  }, [fontSelect]);
  useEffect(() => {
    document.documentElement.classList.toggle("focus-mode", focusMode);
    return () => {
      document.documentElement.classList.remove("focus-mode");
    };
  }, [focusMode]);
  return { focusMode, setFocusMode, help, setHelp };
}
