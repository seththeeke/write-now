import type { StoredDraft } from "../../models/editor";
import type { DraftStore } from "../types";

const DATABASE = "writenow-drafts";
const STORE = "drafts";

function open(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: "letterId" });
    };
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error("The draft store did not open."));
    };
  });
}

function run<T>(
  database: Promise<IDBDatabase>,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest,
): Promise<T> {
  return database.then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const request = action(db.transaction(STORE, mode).objectStore(STORE));
        request.onsuccess = () => {
          resolve(request.result as T);
        };
        request.onerror = () => {
          reject(request.error ?? new Error("The draft store failed."));
        };
      }),
  );
}

/**
 * Drafts in IndexedDB database `writenow-drafts`, keyed by letter id
 * (docs/specs/04-web-app.md section 3), so changes made offline survive a reload.
 */
/* The factory is read on first use, so building the services needs no IndexedDB. */
export function createIndexedDbDrafts(factory?: IDBFactory): DraftStore {
  let database: Promise<IDBDatabase> | undefined;
  const db = (): Promise<IDBDatabase> => (database ??= open(factory ?? indexedDB));
  return {
    get: (letterId) =>
      run<StoredDraft | undefined>(db(), "readonly", (store) => store.get(letterId)),
    put: (draft) =>
      run<undefined>(db(), "readwrite", (store) => store.put(draft)).then(() => undefined),
    remove: (letterId) =>
      run<undefined>(db(), "readwrite", (store) => store.delete(letterId)).then(() => undefined),
  };
}
