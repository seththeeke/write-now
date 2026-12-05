import type { ReactNode } from "react";
import type { ShareState } from "../../models/library";
import { Button } from "../ui/Button";
import { TextField } from "../ui/TextField";

export interface EditorActionsProps {
  title: string;
  onTitle: (title: string) => void;
  share: ShareState | undefined;
  focusMode: boolean;
  onStyle: () => void;
  onShortcuts: () => void;
  onFocusMode: () => void;
  onDelete: () => void;
  /** Absent until the letter is saved, since only a saved letter can be shared. */
  onShare: (() => void) | undefined;
}

/** The title and the editor's own buttons; a sealed letter shows its code and lock (issue #101). */
export function EditorActions(props: EditorActionsProps): ReactNode {
  const sealed =
    props.share !== undefined &&
    (props.share.shareType === "SECRET_CODE" || props.share.shareType === "SECRET_KEY");
  return (
    <div className="flex flex-col gap-3">
      {props.focusMode ? null : (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            <TextField
              label="Title"
              maxLength={200}
              value={props.title}
              onChange={(event) => {
                props.onTitle(event.target.value);
              }}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={props.onStyle}>
              Stationery and font
            </Button>
            <Button variant="ghost" onClick={props.onShortcuts}>
              Shortcuts
            </Button>
            <Button disabled={props.onShare === undefined} onClick={props.onShare}>
              Share
            </Button>
            <Button variant="ghost" onClick={props.onDelete}>
              Delete
            </Button>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {sealed && !props.focusMode ? (
          <p className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900">
            Sealed with code {props.share?.letterCode ?? ""},{" "}
            {props.share?.locked === true ? "locked" : "unlocked"}
          </p>
        ) : (
          <span />
        )}
        <Button variant="ghost" aria-pressed={props.focusMode} onClick={props.onFocusMode}>
          {props.focusMode ? "Show controls" : "Distraction-free"}
        </Button>
      </div>
    </div>
  );
}
