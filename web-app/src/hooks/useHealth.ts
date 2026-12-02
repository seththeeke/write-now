import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { HealthResponse } from "../models/health";
import { useServices } from "../services/ServicesContext";

export function useHealth(): UseQueryResult<HealthResponse> {
  const { health } = useServices();
  return useQuery({ queryKey: ["health"], queryFn: () => health.check(), retry: false });
}
