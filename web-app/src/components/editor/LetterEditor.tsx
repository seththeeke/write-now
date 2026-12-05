import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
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
import { EDITOR_EVENTS, LetterShortcuts } from "./commands";
import { DeleteLetterDialog } from "./DeleteLetterDialog";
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
  onCreated: (id: string) => void;
  onDeleted: () => void;
}

/** The editor (docs/specs/04-web-app.md section 2.5). */
export function LetterEditor({ initial, onCreated, onDeleted }: LetterEditorProps): ReactNode {
  const [title, setTitle] = useState(initial.title);
  const [fontFamily, setFontFamily] = useState(initial.fontFamily);
  const [stationeryKey, setStationeryKey] = useState(initial.stationeryKey);
  const [content, setContent] = useState(initial.content);
  const [edits, setEdits] = useState(0);
  const [panel, setPanel] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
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
  const editor = useEditor({
    extensions: [...letterExtensions({ imageUrl: (id) => previews.get(id) }), LetterShortcuts],
    content: toEditorDoc(initial.content),
    editorProps: {
      attributes: { "aria-label": "Letter text", "aria-multiline": "true", role: "textbox" },
    },
    onUpdate: ({ editor: current }) => {
      setContent(fromEditorDoc(current.getJSON()));
      setEdits((count) => count + 1);
    },
    onBlur: () => void saver.flush(),
  });

  /* A letter not yet created sends every field, because its first save creates it. */
  const send = (changes: DraftChanges): void => {
    const all = {
      title,
      content,
      fontFamily,
      ...(stationeryKey === undefined ? {} : { stationeryKey }),
    };
    saver.change(saver.letterId() === undefined ? { ...all, ...changes } : changes);
  };
  const onContentEdit = useEffectEvent(() => {
    send({ content });
  });
  useEffect(() => {
    if (edits > 0) onContentEdit();
  }, [edits]);
  const { focusMode, setFocusMode, help, setHelp } = useEditorChrome(fontSelect);

  const keepSaved = (letter: LetterResponse): void => {
    setTitle(letter.title);
    setFontFamily(letter.fontFamily);
    setStationeryKey(letter.stationeryKey);
    for (const [id, url] of Object.entries(letter.imageUrls)) previews.set(id, url);
    editor.commands.setContent(toEditorDoc(letter.content), { emitUpdate: false });
    setContent(letter.content);
    void saver.resolve("theirs", letter.revision);
  };
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6">
      <EditorActions
        title={title}
        onTitle={(next) => {
          setTitle(next);
          send({ title: next });
        }}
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
          setConfirmDelete(true);
        }}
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
        onStationery={(key) => {
          setStationeryKey(key);
          if (key !== undefined) send({ stationeryKey: key });
        }}
        onFont={(family) => {
          setFontFamily(family);
          send({ fontFamily: family });
        }}
      />
      <ShortcutsDialog
        open={help}
        onClose={() => {
          setHelp(false);
        }}
      />
      <DeleteLetterDialog
        open={confirmDelete}
        busy={remove.isPending}
        onCancel={() => {
          setConfirmDelete(false);
        }}
        onDelete={() => {
          const id = saver.letterId();
          saver.dispose();
          if (id === undefined) onDeleted();
          else remove.mutate(id, { onSuccess: onDeleted });
        }}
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
