import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import type { BlockListResponse, MeResponse, UpdateMeRequest } from "../models/account";
import { leaveTo } from "../routes/leave";
import { useServices } from "../services/ServicesContext";

/** The senders the user blocked. */
export function useBlocks(): UseQueryResult<BlockListResponse> {
  const { account } = useServices();
  return useQuery({ queryKey: ["blocks"], queryFn: () => account.blocks() });
}

export function useUnblock(): UseMutationResult<void, Error, string> {
  const { account } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) => account.unblock(accountId),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["blocks"] });
    },
  });
}

/** Saves names and email preferences, and keeps the session's account current. */
export function useUpdateMe(): UseMutationResult<MeResponse, Error, UpdateMeRequest> {
  const { account } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (changes: UpdateMeRequest) => account.update(changes),
    onSuccess: (me) => {
      client.setQueryData(["me"], me);
    },
  });
}

/** Deletes the account, signs out, and loads the home page afresh. */
export function useDeleteAccount(): UseMutationResult<void, Error, undefined> {
  const { account, auth } = useServices();
  return useMutation({
    mutationFn: async () => {
      await account.deleteAccount();
      await auth.signOut();
    },
    onSuccess: () => {
      leaveTo("/");
    },
  });
}
