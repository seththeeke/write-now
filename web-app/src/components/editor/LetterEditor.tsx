import { EditorContent, useEditor } from "@tiptap/react";
import { useState, type ReactNode } from "react";
import {
  useAutosave,
  useDeleteLetter,
  useFontCatalog,
  useSavedVersion,
} from "../../hooks/useLetterEditing";
import type { DraftChanges } from "../../models/editor";
import type { LetterContent } from "../../models/letter";
import type { LetterResponse, ShareState } from "../../models/library";
import { LetterSurface } from "../letter/LetterSurface";
import { useEditorChrome } from "../../hooks/useEditorChrome";
import { useLetterFields } from "../../hooks/useLetterFields";
import { EDITOR_EVENTS, LetterShortcuts } from "./commands";
import { EditorDialogs, type EditorDialog } from "./EditorDialogs";
import { ConflictDialog } from "./ConflictDialog";
import { fromEditorDoc, toEditorDoc } from "./convert";
import { EditorActions } from "./EditorActions";
import { EditorStatusBar } from "./EditorStatusBar";
import { EditorToolbar } from "./EditorToolbar";
import { letterExtensions } from "./extensions";
import { PhotoControls } from "./PhotoControls";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { StylePanel } from "./StylePanel";

export interface EditableLetter {
  id: string | undefined;
  revision: number;
  title: string;
  content: LetterContent;
  fontFamily: string;
  stationeryKey: string | undefined;
  imageUrls: Readonly<Record<string, string>>;
  share: ShareState | undefined;
  /** Changes this device kept offline, applied over the loaded letter and saved again. */
  restored: DraftChanges | undefined;
}

export interface LetterEditorProps {
  initial: EditableLetter;
  /** Opens the share flow at once, as `/write/<id>?share=1` asks. */
  openShare: boolean;
  onCreated: (id: string) => void;
  /** Leaves for the library, after a delete or a share. */
  onDeleted: () => void;
}

/** The editor (docs/specs/04-web-app.md section 2.5). */
export function LetterEditor({
  initial,
  openShare,
  onCreated,
  onDeleted,
}: LetterEditorProps): ReactNode {
  const [panel, setPanel] = useState(false);
  const [dialog, setDialog] = useState<EditorDialog>(openShare ? "share" : null);
  const [previews] = useState(() => new Map(Object.entries(initial.imageUrls)));
  const [fontSelect, setFontSelect] = useState<HTMLSelectElement | null>(null);
  const { status, saver } = useAutosave(initial.id, initial.revision, {
    restored: initial.restored,
    onCreated,
  });
  const fonts = useFontCatalog();
  const remove = useDeleteLetter();
  const conflict = status.kind === "conflict" ? status.serverRevision : undefined;
  const saved = useSavedVersion(saver.letterId(), conflict);
  const fields = useLetterFields(initial, saver);
  const { title, content, fontFamily, stationeryKey } = fields;
  const editor = useEditor({
    extensions: [...letterExtensions({ imageUrl: (id) => previews.get(id) }), LetterShortcuts],
    content: toEditorDoc(initial.content),
    editorProps: {
      attributes: { "aria-label": "Letter text", "aria-multiline": "true", role: "textbox" },
    },
    onUpdate: ({ editor: current }) => {
      fields.contentEdited(fromEditorDoc(current.getJSON()));
    },
    onBlur: () => void saver.flush(),
  });

  const { focusMode, setFocusMode, help, setHelp } = useEditorChrome(fontSelect);

  const keepSaved = (letter: LetterResponse): void => {
    for (const [id, url] of Object.entries(letter.imageUrls)) previews.set(id, url);
    editor.commands.setContent(toEditorDoc(letter.content), { emitUpdate: false });
    fields.replace({ ...letter, stationeryKey: letter.stationeryKey });
    void saver.resolve("theirs", letter.revision);
  };
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6">
      <EditorActions
        title={title}
        onTitle={fields.setTitle}
        share={initial.share}
        focusMode={focusMode}
        onStyle={() => {
          setPanel(true);
        }}
        onShortcuts={() => {
          setHelp(true);
        }}
        onFocusMode={() => {
          setFocusMode((on) => !on);
        }}
        onDelete={() => {
          setDialog("delete");
        }}
        onShare={
          saver.letterId() === undefined
            ? undefined
            : () => {
                void saver.flush().then(() => {
                  setDialog("share");
                });
              }
        }
      />
      {focusMode ? null : (
        <EditorToolbar
          editor={editor}
          fonts={fonts.data?.fonts ?? []}
          fontSelect={setFontSelect}
          onInsertPhoto={() => {
            document.dispatchEvent(new CustomEvent(EDITOR_EVENTS.insertPhoto));
          }}
        />
      )}
      <PhotoControls
        editor={editor}
        onPreview={(id, url) => {
          previews.set(id, url);
        }}
      />
      <LetterSurface
        label="Your letter"
        font={fontFamily}
        {...(stationeryKey === undefined ? {} : { stationeryKey })}
      >
        <EditorContent editor={editor} className="letter-editor" />
      </LetterSurface>
      <EditorStatusBar status={status} content={content} onRetry={() => void saver.flush()} />
      <StylePanel
        open={panel}
        onClose={() => {
          setPanel(false);
        }}
        stationeryKey={stationeryKey}
        fontFamily={fontFamily}
        content={content}
        onStationery={fields.setStationeryKey}
        onFont={fields.setFontFamily}
      />
      <ShortcutsDialog
        open={help}
        onClose={() => {
          setHelp(false);
        }}
      />
      <EditorDialogs
        dialog={dialog}
        letterId={saver.letterId()}
        recipient={initial.share?.receiverEmail}
        deleting={remove.isPending}
        onClose={() => {
          setDialog(null);
        }}
        onDelete={() => {
          const id = saver.letterId();
          saver.dispose();
          if (id === undefined) onDeleted();
          else remove.mutate(id, { onSuccess: onDeleted });
        }}
        onDone={onDeleted}
      />
      {conflict === undefined ? null : (
        <ConflictDialog
          mine={{ content, fontFamily, ...(stationeryKey === undefined ? {} : { stationeryKey }) }}
          saved={saved.data}
          imageUrls={Object.fromEntries(previews)}
          onKeepMine={() => void saver.resolve("mine", conflict)}
          onKeepSaved={keepSaved}
        />
      )}
    </div>
  );
}
