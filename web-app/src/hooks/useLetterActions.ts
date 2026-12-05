import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { useServices } from "../services/ServicesContext";

/** The letters a bulk action could not change, with the first reason given. */
export interface BulkResult {
  failed: string[];
  reason?: string;
}

/** Runs one action per letter, all at once, and reports the ones that failed instead of stopping. */
export async function eachLetter(
  ids: readonly string[],
  action: (id: string) => Promise<unknown>,
): Promise<BulkResult> {
  const results = await Promise.allSettled(ids.map((id) => action(id)));
  const failed = ids.filter((_, index) => results[index]?.status === "rejected");
  const first = results.find(
    (result): result is PromiseRejectedResult => result.status === "rejected",
  );
  return first === undefined
    ? { failed }
    : { failed, reason: first.reason instanceof Error ? first.reason.message : "Unknown error." };
}

const letters = (n: number): string => (n === 1 ? "1 letter" : `${String(n)} letters`);

/** The toast after a bulk action: what was done, or how many failed and why. */
export function bulkMessage(
  verb: "move" | "delete",
  total: number,
  result: BulkResult,
  folderName?: string,
): { message: string; tone: "success" | "danger" } {
  if (result.failed.length > 0) {
    return {
      message: `Could not ${verb} ${letters(result.failed.length)}: ${result.reason ?? "Unknown error."}`,
      tone: "danger",
    };
  }
  return {
    message:
      verb === "move"
        ? `Moved ${letters(total)} to ${folderName ?? "Unfiled"}.`
        : `Deleted ${letters(total)}.`,
    tone: "success",
  };
}

/** Refreshes everything a change to letters can touch: the lists, folder counts and scheduled shares. */
function useRefresh(): () => Promise<void> {
  const client = useQueryClient();
  return async () => {
    await Promise.all(
      ["letters", "folders", "scheduled"].map((key) =>
        client.invalidateQueries({ queryKey: [key] }),
      ),
    );
  };
}

/** Files letters in a folder, or unfiles them with null (docs/specs/10-web-experience.md section 2.5 rule 5). */
export function useMoveLetters(): UseMutationResult<
  BulkResult,
  Error,
  { ids: readonly string[]; folderId: string | null }
> {
  const { library } = useServices();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ ids, folderId }) => eachLetter(ids, (id) => library.moveLetter(id, folderId)),
    onSettled: refresh,
  });
}

/** Renames a letter in place: reads it for its revision and saves the title. */
export function useRenameLetter(): UseMutationResult<void, Error, { id: string; title: string }> {
  const { letters } = useServices();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, title }) => {
      const letter = await letters.get(id);
      await letters.update(id, { expectedRevision: letter.revision, title });
    },
    onSettled: refresh,
  });
}

/** Deletes letters, each with its own request, reporting any that failed. */
export function useDeleteLetters(): UseMutationResult<BulkResult, Error, readonly string[]> {
  const { letters } = useServices();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (ids) => eachLetter(ids, (id) => letters.remove(id)),
    onSettled: refresh,
  });
}
