import {
  LIBRARY_FOLDERS,
  LIBRARY_LETTERS,
  LIBRARY_SCHEDULED,
  RECIPIENT_INBOX,
} from "../../../test-data/library";
import type { Folder, InboxItem, LetterSummary, ScheduledShare } from "../../models/library";
import type {
  AuthService,
  InboxService,
  LetterService,
  LibraryService,
  ScheduledService,
  UploadService,
} from "../types";
import { ApiError } from "../live/http";
import { createMemoryLetterService, createMemoryUploads } from "./memoryLetterService";

interface UserLibrary {
  letters: LetterSummary[];
  folders: Folder[];
  scheduled: ScheduledShare[];
  inbox: InboxItem[];
}

/** Each dev user's library, made on first use: the author owns the sample letters, the recipient their inbox. */
function seedFor(userId: string): UserLibrary {
  return {
    letters: userId === "dev-author" ? structuredClone(LIBRARY_LETTERS) : [],
    folders: userId === "dev-author" ? structuredClone(LIBRARY_FOLDERS) : [],
    scheduled: userId === "dev-author" ? structuredClone(LIBRARY_SCHEDULED) : [],
    inbox: userId === "dev-recipient" ? structuredClone(RECIPIENT_INBOX) : [],
  };
}

export interface MemoryLibrary {
  library: LibraryService;
  inbox: InboxService;
  scheduled: ScheduledService;
  letters: LetterService;
  uploads: UploadService;
}

/** The library, inbox and scheduled shares in memory; state lives on the instance. */
export function createMemoryLibrary(auth: Pick<AuthService, "currentUser">): MemoryLibrary {
  const users = new Map<string, UserLibrary>();
  let nextFolder = 0;
  const mine = async (): Promise<UserLibrary> => {
    const user = await auth.currentUser();
    if (user === null) throw new Error("Sign in to continue.");
    let library = users.get(user.id);
    if (library === undefined) {
      library = seedFor(user.id);
      users.set(user.id, library);
    }
    return library;
  };
  const uploads = createMemoryUploads();
  const letters = createMemoryLetterService(
    {
      summaries: async () => (await mine()).letters,
      scheduled: async () => (await mine()).scheduled,
      owner: async () => `account-${(await auth.currentUser())?.id ?? ""}`,
    },
    uploads.urls,
  );
  const folderOf = (library: UserLibrary, id: string): Folder => {
    const folder = library.folders.find((candidate) => candidate.id === id);
    if (folder === undefined) throw new Error("That folder no longer exists.");
    return folder;
  };
  return {
    letters,
    uploads,
    library: {
      async letters({ folderId }) {
        const { letters } = await mine();
        return {
          letters: letters
            .filter((letter) =>
              folderId === undefined
                ? true
                : folderId === "none"
                  ? letter.folderId === undefined
                  : letter.folderId === folderId,
            )
            .sort((a, b) => b.lastModifiedTimestamp - a.lastModifiedTimestamp),
        };
      },
      async moveLetter(id, folderId) {
        const library = await mine();
        const letter = library.letters.find((candidate) => candidate.id === id);
        if (letter === undefined) throw new Error("That letter no longer exists.");
        if (folderId === null) delete letter.folderId;
        else letter.folderId = folderOf(library, folderId).id;
      },
      async folders() {
        const { folders } = await mine();
        return { folders: [...folders].sort((a, b) => a.name.localeCompare(b.name)) };
      },
      async createFolder(name) {
        const library = await mine();
        const folder = { id: `folder-${String((nextFolder += 1))}`, name, createdAt: Date.now() };
        library.folders.push(folder);
        return folder;
      },
      async renameFolder(id, name) {
        const folder = folderOf(await mine(), id);
        folder.name = name;
        return { ...folder };
      },
      async deleteFolder(id) {
        const library = await mine();
        folderOf(library, id);
        library.folders = library.folders.filter((folder) => folder.id !== id);
        for (const letter of library.letters) if (letter.folderId === id) delete letter.folderId;
      },
    },
    inbox: {
      /* Memory mode keeps no letters across users, so no sealed letter can be opened here. */
      unlock: () => Promise.reject(new ApiError(404, "NOT_FOUND", "Not found.")),
      async list() {
        const { inbox } = await mine();
        return { letters: [...inbox].sort((a, b) => b.sentTimestamp - a.sentTimestamp) };
      },
    },
    scheduled: {
      async list() {
        const { scheduled } = await mine();
        return { shares: [...scheduled].sort((a, b) => a.sendAt.localeCompare(b.sendAt)) };
      },
      async cancel(letterId) {
        const library = await mine();
        library.scheduled = library.scheduled.filter((share) => share.letterId !== letterId);
      },
    },
  };
}
