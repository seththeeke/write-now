import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import type { LetterResponse, ScheduledShare } from "../models/library";
import type {
  PublicLetter,
  ScheduleShareRequest,
  ShareLetterRequest,
  ShareResult,
} from "../models/share";
import { useServices } from "../services/ServicesContext";

/** Refreshes what a share changes: the letter, the library cards and the scheduled list. */
function useShareRefresh(id: string): () => Promise<void> {
  const client = useQueryClient();
  return async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["letter", id] }),
      client.invalidateQueries({ queryKey: ["letters"] }),
      client.invalidateQueries({ queryKey: ["scheduled"] }),
    ]);
  };
}

export function useShareLetter(
  id: string,
): UseMutationResult<ShareResult, Error, ShareLetterRequest> {
  const { letters } = useServices();
  const refresh = useShareRefresh(id);
  return useMutation({ mutationFn: (request) => letters.share(id, request), onSuccess: refresh });
}

export function useScheduleShare(
  id: string,
): UseMutationResult<ScheduledShare, Error, ScheduleShareRequest> {
  const { letters } = useServices();
  const refresh = useShareRefresh(id);
  return useMutation({
    mutationFn: (request) => letters.schedule(id, request),
    onSuccess: refresh,
  });
}

/** A public letter by id, for anyone with the link. */
export function usePublicLetter(id: string): UseQueryResult<PublicLetter> {
  const { letters } = useServices();
  return useQuery({
    queryKey: ["public-letter", id],
    queryFn: () => letters.readPublic(id),
    retry: false,
  });
}

/** Opens a sealed letter with its code, and keeps the opened letter as the letter's data. */
export function useUnlockLetter(id: string): UseMutationResult<LetterResponse, Error, string> {
  const { inbox } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (code) => inbox.unlock(id, code),
    onSuccess: async (letter) => {
      client.setQueryData(["letter", id], letter);
      await client.invalidateQueries({ queryKey: ["inbox"] });
    },
  });
}
