import type { ReactNode } from "react";
import type { LetterContent } from "../../models/letter";
import type { LetterResponse } from "../../models/library";
import { LetterSurface } from "../letter/LetterSurface";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Spinner } from "../ui/Spinner";

export interface ConflictDialogProps {
  mine: { content: LetterContent; fontFamily: string; stationeryKey?: string };
  saved: LetterResponse | undefined;
  imageUrls: Readonly<Record<string, string>>;
  onKeepMine: () => void;
  onKeepSaved: (saved: LetterResponse) => void;
}

/**
 * A save found a newer version (docs/specs/04-web-app.md section 2.5 rule 5):
 * both versions side by side, and the user keeps one.
 */
export function ConflictDialog({
  mine,
  saved,
  imageUrls,
  onKeepMine,
  onKeepSaved,
}: ConflictDialogProps): ReactNode {
  return (
    <Dialog open title="This letter changed elsewhere" onClose={onKeepMine}>
      <p>
        It was saved from another tab or device while you were writing. Choose the version to keep.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <section aria-label="Your version" className="flex flex-col gap-2">
          <h3 className="font-semibold">Your version</h3>
          <Button onClick={onKeepMine}>Keep my version</Button>
          <LetterSurface
            label="Your version"
            content={mine.content}
            font={mine.fontFamily}
            {...(mine.stationeryKey === undefined ? {} : { stationeryKey: mine.stationeryKey })}
            imageUrls={imageUrls}
          />
        </section>
        <section aria-label="Saved version" className="flex flex-col gap-2">
          <h3 className="font-semibold">Saved version</h3>
          {saved === undefined ? (
            <Spinner label="Loading the saved version" />
          ) : (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  onKeepSaved(saved);
                }}
              >
                Keep the saved version
              </Button>
              <LetterSurface
                label="Saved version"
                content={saved.content}
                font={saved.fontFamily}
                {...(saved.stationeryKey === undefined
                  ? {}
                  : { stationeryKey: saved.stationeryKey })}
                imageUrls={saved.imageUrls}
              />
            </>
          )}
        </section>
      </div>
    </Dialog>
  );
}
