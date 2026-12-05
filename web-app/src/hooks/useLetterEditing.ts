import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState } from "react";
import { createAutosaver, type Autosaver, type SaveStatus } from "./autosave";
import { DEFAULT_LETTER_FONT } from "../letter/fonts";
import type { DraftChanges, FontCatalogResponse, StoredDraft } from "../models/editor";
import type { LetterContent } from "../models/letter";
import type { LetterResponse } from "../models/library";
import { useServices } from "../services/ServicesContext";

/** What a new letter starts as: one empty paragraph. */
export const EMPTY_CONTENT: LetterContent = {
  version: 1,
  blocks: [{ type: "paragraph", align: "LEFT", runs: [] }],
};

/** One letter in full; idle when there is no id yet. */
export function useLetter(id: string | undefined): UseQueryResult<LetterResponse> {
  const { letters } = useServices();
  return useQuery({
    queryKey: ["letter", id],
    queryFn: id === undefined ? skipToken : () => letters.get(id),
    staleTime: Infinity,
  });
}

export function useFontCatalog(): UseQueryResult<FontCatalogResponse> {
  const { catalog } = useServices();
  return useQuery({ queryKey: ["fonts"], queryFn: () => catalog.fonts(), staleTime: 3_600_000 });
}

export function useDeleteLetter(): UseMutationResult<void, Error, string> {
  const { letters } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id) => letters.remove(id),
    onSuccess: () => client.invalidateQueries({ queryKey: ["letters"] }),
  });
}

/** A draft this device kept for the letter while offline, if any. */
export function useStoredDraft(key: string, enabled = true): UseQueryResult<StoredDraft | null> {
  const { drafts } = useServices();
  return useQuery({
    queryKey: ["draft", key],
    queryFn: async () => (await drafts.get(key)) ?? null,
    enabled,
    staleTime: Infinity,
    gcTime: 0,
  });
}

/**
 * Autosave for the open letter (docs/specs/04-web-app.md section 2.5 rule 5): it
 * saves when the browser comes back online and on leaving the page. A letter
 * without an id is created by its first save, so the editor sends every field
 * until then.
 */
export function useAutosave(
  letterId: string | undefined,
  revision: number,
  events: { restored: DraftChanges | undefined; onCreated: (id: string) => void },
): {
  status: SaveStatus;
  saver: Autosaver;
} {
  const { letters, drafts } = useServices();
  const client = useQueryClient();
  const [status, setStatus] = useState<SaveStatus>({ kind: "idle" });
  const [saver] = useState(() =>
    createAutosaver({
      letterId,
      revision,
      drafts,
      onStatus: setStatus,
      async save(id, changes, expectedRevision) {
        if (id === undefined) {
          return letters.create({
            title: changes.title ?? "",
            content: changes.content ?? EMPTY_CONTENT,
            fontFamily: changes.fontFamily ?? DEFAULT_LETTER_FONT,
            ...(changes.stationeryKey === undefined
              ? {}
              : { stationeryKey: changes.stationeryKey }),
          });
        }
        const saved = await letters.update(id, { expectedRevision, ...changes });
        return { id, ...saved };
      },
    }),
  );
  /* Changes kept offline are saved again as soon as the editor opens. */
  const restore = useEffectEvent(() => {
    if (events.restored !== undefined) saver.change(events.restored);
  });
  useEffect(() => {
    restore();
  }, []);
  const created = saver.letterId();
  const { onCreated } = events;
  useEffect(() => {
    if (created !== undefined && created !== letterId) onCreated(created);
  }, [created, letterId, onCreated]);
  useEffect(() => {
    const online = (): void => {
      void saver.flush();
    };
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("online", online);
      void saver.flush().then(() => client.invalidateQueries({ queryKey: ["letters"] }));
      saver.dispose();
    };
  }, [saver, client]);
  return { status, saver };
}

/** The version a conflicting save found, fetched only while the conflict is open. */
export function useSavedVersion(
  id: string | undefined,
  serverRevision: number | undefined,
): UseQueryResult<LetterResponse> {
  const { letters } = useServices();
  return useQuery({
    queryKey: ["letter-saved", id, serverRevision],
    queryFn: id === undefined || serverRevision === undefined ? skipToken : () => letters.get(id),
    gcTime: 0,
  });
}

/** Uploads a prepared photo with progress (docs/specs/04-web-app.md section 2.5 rule 7). */
export function useUploadPhoto(): UseMutationResult<
  string,
  Error,
  { photo: Blob; onProgress: (fraction: number) => void }
> {
  const { uploads } = useServices();
  return useMutation({ mutationFn: ({ photo, onProgress }) => uploads.upload(photo, onProgress) });
}
