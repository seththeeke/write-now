import type { MeResponse, UpdateMeRequest } from "../models/account";
import type { AuthUser, DevUser, SignInResult, SignUpInput } from "../models/auth";
import type { HealthResponse } from "../models/health";
import type {
  Folder,
  FolderListResponse,
  InboxResponse,
  LetterListResponse,
  ScheduledShareListResponse,
} from "../models/library";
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

/** Sign-in with the stage's Cognito pool, or the local dev header (docs/specs/04-web-app.md section 2.3). */
export interface AuthService {
  currentUser(): Promise<AuthUser | null>;
  signIn(email: string, password: string): Promise<SignInResult>;
  signUp(input: SignUpInput): Promise<void>;
  confirmSignUp(email: string, code: string): Promise<void>;
  resendCode(email: string): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  confirmPasswordReset(email: string, code: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** The users a local build offers in place of a password; empty against Cognito. */
  devUsers(): DevUser[];
  /** Signs in as a dev user; only dev and memory implementations accept it. */
  signInAs(user: DevUser): Promise<void>;
  /** The headers that sign an API request in. */
  authHeaders(): Promise<Record<string, string>>;
}

/** The signed-in user's account (`/v1/me`). */
export interface AccountService {
  me(): Promise<MeResponse>;
  update(changes: UpdateMeRequest): Promise<MeResponse>;
}

/** The signed-in user's letters and folders (docs/specs/04-web-app.md section 2.7). */
export interface LibraryService {
  letters(query: { folderId?: string; cursor?: string }): Promise<LetterListResponse>;
  /** Files a letter in a folder, or unfiles it with null. */
  moveLetter(id: string, folderId: string | null): Promise<void>;
  folders(): Promise<FolderListResponse>;
  createFolder(name: string): Promise<Folder>;
  renameFolder(id: string, name: string): Promise<Folder>;
  /** Deletes a folder; its letters become unfiled. */
  deleteFolder(id: string): Promise<void>;
}

/** Letters others sent the user. */
export interface InboxService {
  list(cursor?: string): Promise<InboxResponse>;
}

/** The user's pending scheduled shares. */
export interface ScheduledService {
  list(): Promise<ScheduledShareListResponse>;
  cancel(letterId: string): Promise<void>;
}

export interface Services {
  health: HealthService;
  catalog: CatalogService;
  contact: ContactService;
  auth: AuthService;
  account: AccountService;
  library: LibraryService;
  inbox: InboxService;
  scheduled: ScheduledService;
}
