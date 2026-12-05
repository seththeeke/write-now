import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type UseInfiniteQueryResult,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import type {
  Folder,
  FolderListResponse,
  InboxResponse,
  LetterListResponse,
  ScheduledShareListResponse,
} from "../models/library";
import { useServices } from "../services/ServicesContext";

/** The user's letters, newest edit first, a page at a time; `folderId` `none` lists unfiled letters. */
export function useLetters(
  folderId?: string,
): UseInfiniteQueryResult<InfiniteData<LetterListResponse>> {
  const { library } = useServices();
  return useInfiniteQuery({
    queryKey: ["letters", folderId ?? "all"],
    queryFn: ({ pageParam }) =>
      library.letters({
        ...(folderId === undefined ? {} : { folderId }),
        ...(pageParam === undefined ? {} : { cursor: pageParam }),
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.cursor,
  });
}

export function useFolders(): UseQueryResult<FolderListResponse> {
  const { library } = useServices();
  return useQuery({ queryKey: ["folders"], queryFn: () => library.folders() });
}

/** Refreshes the letters and folders after a change to either. */
function useLibraryRefresh(): () => Promise<void> {
  const client = useQueryClient();
  return async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["letters"] }),
      client.invalidateQueries({ queryKey: ["folders"] }),
    ]);
  };
}

export function useMoveLetter(): UseMutationResult<
  void,
  Error,
  { id: string; folderId: string | null }
> {
  const { library } = useServices();
  const refresh = useLibraryRefresh();
  return useMutation({
    mutationFn: ({ id, folderId }) => library.moveLetter(id, folderId),
    onSuccess: refresh,
  });
}

export function useCreateFolder(): UseMutationResult<Folder, Error, string> {
  const { library } = useServices();
  const refresh = useLibraryRefresh();
  return useMutation({ mutationFn: (name) => library.createFolder(name), onSuccess: refresh });
}

export function useRenameFolder(): UseMutationResult<Folder, Error, { id: string; name: string }> {
  const { library } = useServices();
  const refresh = useLibraryRefresh();
  return useMutation({
    mutationFn: ({ id, name }) => library.renameFolder(id, name),
    onSuccess: refresh,
  });
}

export function useDeleteFolder(): UseMutationResult<void, Error, string> {
  const { library } = useServices();
  const refresh = useLibraryRefresh();
  return useMutation({ mutationFn: (id) => library.deleteFolder(id), onSuccess: refresh });
}

/** Letters others sent the user, newest first, a page at a time. */
export function useInbox(): UseInfiniteQueryResult<InfiniteData<InboxResponse>> {
  const { inbox } = useServices();
  return useInfiniteQuery({
    queryKey: ["inbox"],
    queryFn: ({ pageParam }) => inbox.list(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.cursor,
  });
}

export function useScheduledShares(): UseQueryResult<ScheduledShareListResponse> {
  const { scheduled } = useServices();
  return useQuery({ queryKey: ["scheduled"], queryFn: () => scheduled.list() });
}

export function useCancelScheduledShare(): UseMutationResult<void, Error, string> {
  const { scheduled } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (letterId) => scheduled.cancel(letterId),
    onSuccess: () => client.invalidateQueries({ queryKey: ["scheduled"] }),
  });
}
