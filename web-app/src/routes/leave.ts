/** Loads a page afresh, dropping every in-memory trace of the session, as deleting an account does. */
export function leaveTo(path: string, location: Pick<Location, "replace"> = window.location): void {
  location.replace(path);
}
