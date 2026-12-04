import { useEffect } from "react";
import { createFontLoader, type FontLoader } from "../letter/fonts";

let shared: FontLoader | undefined;

/** The page's font loader, created on first use because it needs the document. */
export function sharedFontLoader(): FontLoader {
  shared ??= createFontLoader();
  return shared;
}

/** Loads every family a letter uses; text renders in the fallback face until each arrives. */
export function useLetterFonts(families: readonly string[], loader?: FontLoader): void {
  const key = [...new Set(families.filter((family) => family.length > 0))].sort().join("|");
  useEffect(() => {
    const active = loader ?? sharedFontLoader();
    if (key.length === 0) return;
    for (const family of key.split("|")) void active.load(family);
  }, [key, loader]);
}
