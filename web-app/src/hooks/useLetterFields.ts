import { useEffect, useEffectEvent, useState } from "react";
import type { DraftChanges } from "../models/editor";
import type { LetterContent } from "../models/letter";
import type { Autosaver } from "./autosave";

export interface LetterFields {
  title: string;
  content: LetterContent;
  fontFamily: string;
  stationeryKey: string | undefined;
}

/**
 * The editor's four saved fields, each change handed to autosave. A letter not
 * yet created sends every field, because its first save creates it; content
 * edits arrive from the editor and are sent after the render that holds them.
 */
export function useLetterFields(
  initial: LetterFields,
  saver: Autosaver,
): LetterFields & {
  setTitle: (title: string) => void;
  setFontFamily: (family: string) => void;
  setStationeryKey: (key: string | undefined) => void;
  contentEdited: (content: LetterContent) => void;
  /** Takes another version whole without saving it, as keeping the saved version does. */
  replace: (fields: LetterFields) => void;
} {
  const [fields, setFields] = useState(initial);
  const [edits, setEdits] = useState(0);
  const send = (changes: DraftChanges): void => {
    const { stationeryKey, ...rest } = fields;
    const all = { ...rest, ...(stationeryKey === undefined ? {} : { stationeryKey }) };
    saver.change(saver.letterId() === undefined ? { ...all, ...changes } : changes);
  };
  const onContentEdit = useEffectEvent(() => {
    send({ content: fields.content });
  });
  useEffect(() => {
    if (edits > 0) onContentEdit();
  }, [edits]);
  return {
    ...fields,
    setTitle: (title) => {
      setFields((current) => ({ ...current, title }));
      send({ title });
    },
    setFontFamily: (fontFamily) => {
      setFields((current) => ({ ...current, fontFamily }));
      send({ fontFamily });
    },
    setStationeryKey: (stationeryKey) => {
      setFields((current) => ({ ...current, stationeryKey }));
      if (stationeryKey !== undefined) send({ stationeryKey });
    },
    contentEdited: (content) => {
      setFields((current) => ({ ...current, content }));
      setEdits((count) => count + 1);
    },
    replace: setFields,
  };
}
