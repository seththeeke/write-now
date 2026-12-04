import type { HealthResponse } from "../models/health";
import type {
  ContactRequest,
  PublicStatsResponse,
  StationeryCatalogResponse,
} from "../models/marketing";

/** One interface per service; live and memory implementations sit behind each (web-app/README.md section 2). */

export interface HealthService {
  check(): Promise<HealthResponse>;
}

/** The public catalogs and statistics (docs/specs/03-backend.md sections 2.4 and 2.9). */
export interface CatalogService {
  stationery(): Promise<StationeryCatalogResponse>;
  stats(): Promise<PublicStatsResponse>;
}

export interface ContactService {
  send(request: ContactRequest): Promise<void>;
}

export interface Services {
  health: HealthService;
  catalog: CatalogService;
  contact: ContactService;
}
