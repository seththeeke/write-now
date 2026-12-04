import {
  useMutation,
  useQuery,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import type {
  ContactRequest,
  PublicStatsResponse,
  StationeryCatalogResponse,
} from "../models/marketing";
import { useServices } from "../services/ServicesContext";

/** The stationery catalog; it changes only with a deploy, so it stays fresh for an hour. */
export function useStationeryCatalog(): UseQueryResult<StationeryCatalogResponse> {
  const { catalog } = useServices();
  return useQuery({
    queryKey: ["stationery"],
    queryFn: () => catalog.stationery(),
    staleTime: 3_600_000,
  });
}

/** Public letter totals; the API caches them for an hour, and a failure hides them rather than retrying. */
export function usePublicStats(): UseQueryResult<PublicStatsResponse> {
  const { catalog } = useServices();
  return useQuery({
    queryKey: ["stats"],
    queryFn: () => catalog.stats(),
    retry: false,
    staleTime: 3_600_000,
  });
}

export function useSendContact(): UseMutationResult<void, Error, ContactRequest> {
  const { contact } = useServices();
  return useMutation({ mutationFn: (request: ContactRequest) => contact.send(request) });
}
