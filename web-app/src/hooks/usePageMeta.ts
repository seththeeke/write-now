import { useEffect } from "react";
import { OG_IMAGE, SITE_NAME, type PageMeta } from "../routes/pageMeta";

function setMeta(attribute: "name" | "property", key: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (element === null) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.append(element);
  }
  element.content = content;
}

/** The head tags of a page: title, description and Open Graph, the same ones prerendering writes. */
export function headTags(
  meta: PageMeta,
): { attribute: "name" | "property"; key: string; content: string }[] {
  return [
    { attribute: "name", key: "description", content: meta.description },
    { attribute: "property", key: "og:title", content: meta.title },
    { attribute: "property", key: "og:description", content: meta.description },
    { attribute: "property", key: "og:image", content: OG_IMAGE },
    { attribute: "property", key: "og:site_name", content: SITE_NAME },
    { attribute: "property", key: "og:type", content: "website" },
  ];
}

/** Sets the document title and head tags for the page being shown. */
export function usePageMeta(meta: PageMeta): void {
  useEffect(() => {
    document.title = meta.title;
    for (const tag of headTags(meta)) setMeta(tag.attribute, tag.key, tag.content);
  }, [meta]);
}
