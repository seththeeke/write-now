import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { useEffect, useState, type ReactNode } from "react";
import { useUploadPhoto } from "../../hooks/useLetterEditing";
import { preparePhoto } from "../../letter/photos";
import { cx, FOCUS_RING, TARGET } from "../ui/classes";
import { TextField } from "../ui/TextField";
import { EDITOR_EVENTS } from "./commands";

export interface PhotoControlsProps {
  editor: Editor;
  /** Keeps a local preview of each upload, which the editor shows until a reload brings presigned URLs. */
  onPreview: (attachmentId: string, url: string) => void;
}

/** Insert photo (docs/specs/04-web-app.md section 2.5 rule 7) and the selected photo's description and size. */
export function PhotoControls({ editor, onPreview }: PhotoControlsProps): ReactNode {
  const [input, setInput] = useState<HTMLInputElement | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const upload = useUploadPhoto();
  const image = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      current.isActive("letterImage")
        ? {
            /* The node's attributes always have their defaults. */
            alt: current.getAttributes("letterImage")["alt"] as string,
            size: current.getAttributes("letterImage")["size"] as string,
          }
        : null,
  });
  useEffect(() => {
    const open = (): void => {
      input?.click();
    };
    document.addEventListener(EDITOR_EVENTS.insertPhoto, open);
    return () => {
      document.removeEventListener(EDITOR_EVENTS.insertPhoto, open);
    };
  }, [input]);

  const insert = async (file: File): Promise<void> => {
    setError(null);
    setProgress(0);
    try {
      const photo = await preparePhoto(file);
      const attachmentId = await upload.mutateAsync({ photo, onProgress: setProgress });
      if (typeof URL.createObjectURL === "function")
        onPreview(attachmentId, URL.createObjectURL(photo));
      editor
        .chain()
        .focus()
        .insertContent({ type: "letterImage", attrs: { attachmentId, alt: "", size: "MEDIUM" } })
        .run();
    } catch (failure: unknown) {
      /* Preparing and uploading fail only with errors that say what went wrong. */
      setError((failure as Error).message);
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={setInput}
        type="file"
        accept="image/*"
        aria-label="Choose a photo"
        tabIndex={-1}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file !== undefined) void insert(file);
        }}
      />
      {progress === null ? null : (
        <label className="flex items-center gap-2 text-sm">
          Uploading photo
          <progress max={1} value={progress} />
        </label>
      )}
      {error === null ? null : (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      {image === null ? null : (
        <div className="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-3">
          <TextField
            label="Photo description"
            hint="Read aloud to people who cannot see the photo."
            maxLength={200}
            value={image.alt}
            onChange={(event) => {
              editor.commands.updateAttributes("letterImage", { alt: event.target.value });
            }}
          />
          <label className="flex flex-col text-sm font-semibold">
            Photo size
            <select
              className={cx(
                "rounded-lg border border-ink/20 bg-white px-2 font-normal",
                TARGET,
                FOCUS_RING,
              )}
              value={image.size}
              onChange={(event) => {
                editor.commands.updateAttributes("letterImage", { size: event.target.value });
              }}
            >
              <option value="SMALL">Small</option>
              <option value="MEDIUM">Medium</option>
              <option value="FULL">Full width</option>
            </select>
          </label>
        </div>
      )}
    </div>
  );
}
