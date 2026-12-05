import type { ReactNode } from "react";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { SHORTCUTS } from "./commands";

const isMac = (): boolean =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** Every editor action with its shortcut (docs/specs/04-web-app.md section 2.5 rule 3). */
export function ShortcutsDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): ReactNode {
  const mod = isMac() ? "Cmd" : "Ctrl";
  return (
    <Dialog open={open} title="Keyboard shortcuts" onClose={onClose}>
      <table className="w-full text-left">
        <thead>
          <tr>
            <th scope="col" className="py-1">
              Action
            </th>
            <th scope="col" className="py-1">
              Keys
            </th>
          </tr>
        </thead>
        <tbody>
          {SHORTCUTS.map((shortcut) => (
            <tr key={shortcut.action} className="border-t border-ink/10">
              <td className="py-1 pr-4">{shortcut.action}</td>
              <td className="py-1">
                <kbd>{shortcut.keys.replace(/Mod/g, mod)}</kbd>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* Inside the scrolling body, so a long list stays reachable from the keyboard. */}
      <div className="mt-4 flex justify-end">
        <Button onClick={onClose}>Done</Button>
      </div>
    </Dialog>
  );
}
