import type { Services } from "./types";

const never = <T>(): Promise<T> => new Promise<T>(() => undefined);

/**
 * Services for build-time prerendering: every call stays pending, so data
 * sections render their loading state into the static HTML, and the browser
 * fills them in after it starts the app.
 */
export function createPendingServices(): Services {
  return {
    health: { check: never },
    catalog: { stationery: never, stats: never, fonts: never },
    contact: { send: never },
    auth: {
      currentUser: never,
      signIn: never,
      signUp: never,
      confirmSignUp: never,
      resendCode: never,
      requestPasswordReset: never,
      confirmPasswordReset: never,
      signOut: never,
      devUsers: () => [],
      signInAs: never,
      authHeaders: never,
    },
    account: { me: never, update: never, blocks: never, unblock: never, deleteAccount: never },
    library: {
      letters: never,
      moveLetter: never,
      folders: never,
      createFolder: never,
      renameFolder: never,
      deleteFolder: never,
    },
    inbox: { list: never, unlock: never },
    scheduled: { list: never, cancel: never },
    letters: {
      get: never,
      create: never,
      update: never,
      remove: never,
      share: never,
      schedule: never,
      readPublic: never,
      importPhoto: never,
    },
    uploads: { upload: never },
    drafts: { get: never, put: never, remove: never },
  };
}
