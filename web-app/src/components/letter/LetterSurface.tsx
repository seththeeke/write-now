import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLetterFonts } from "../../hooks/useLetterFonts";
import { DEFAULT_LETTER_FONT, fontFamilyCss, type FontLoader } from "../../letter/fonts";
import {
  BASE_FONT_SIZE,
  PAGE_HEIGHT,
  PAGE_PADDING,
  PAGE_WIDTH,
  scaleFor,
  stationeryUrl,
} from "../../letter/layout";
import { blockRuns, type LetterContent } from "../../models/letter";
import { LetterBlocks } from "./LetterBlocks";

export interface LetterSurfaceProps {
  /** Rich content; when absent, `legacyBody` renders as plain text with its line breaks. */
  content?: LetterContent;
  legacyBody?: string;
  /** The letter's font family; the default letter font when absent. */
  font?: string;
  /** The stationery catalog key; plain paper when absent. */
  stationeryKey?: string;
  imageUrls?: Readonly<Record<string, string>>;
  /** Names the letter for assistive technology, such as "Letter from Grace". */
  label: string;
  fontLoader?: FontLoader;
  /** Drawn on the page in place of the content, as the editor does. */
  children?: ReactNode;
}

/**
 * A letter drawn on its stationery (docs/specs/04-web-app.md sections 2.6 and
 * 2.9): a fixed-size page scaled to the available width. The stationery is a CSS
 * background, never an image element, so browsers offer no save-image menu (issue
 * #102); long letters repeat the stationery page by page.
 */
export function LetterSurface({
  content,
  legacyBody,
  font = DEFAULT_LETTER_FONT,
  stationeryKey,
  imageUrls = {},
  label,
  fontLoader,
  children,
}: LetterSurfaceProps): ReactNode {
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const page = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(PAGE_HEIGHT);
  const runFonts = (content?.blocks ?? []).flatMap(blockRuns).flatMap((run) => run.font ?? []);
  useLetterFonts([font, ...runFonts], fontLoader);

  useEffect(() => {
    if (frame === null) return undefined;
    const measure = (): void => {
      setScale(scaleFor(frame.clientWidth));
      setHeight(Math.max(PAGE_HEIGHT, page.current?.scrollHeight ?? PAGE_HEIGHT));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    /* The page grows as an editor's content does. */
    if (page.current !== null) observer.observe(page.current);
    return () => {
      observer.disconnect();
    };
  }, [frame, content, legacyBody]);

  return (
    <div ref={setFrame} className="w-full min-w-0 [contain:inline-size]">
      <article
        aria-label={label}
        className="relative mx-auto overflow-hidden rounded-sm shadow-lg"
        style={{ width: PAGE_WIDTH * scale, height: height * scale }}
      >
        <div
          ref={page}
          data-testid="letter-page"
          className="absolute top-0 left-0 origin-top-left bg-white text-[#1A1A1A]"
          style={{
            width: PAGE_WIDTH,
            minHeight: PAGE_HEIGHT,
            transform: `scale(${String(scale)})`,
            padding: `${String(PAGE_PADDING.top)}px ${String(PAGE_PADDING.side)}px ${String(PAGE_PADDING.bottom)}px`,
            fontFamily: fontFamilyCss(font),
            fontSize: BASE_FONT_SIZE,
            lineHeight: 1.5,
            ...(stationeryKey === undefined
              ? {}
              : {
                  backgroundImage: `url("${stationeryUrl(stationeryKey)}")`,
                  backgroundSize: `${String(PAGE_WIDTH)}px ${String(PAGE_HEIGHT)}px`,
                  backgroundRepeat: "repeat-y",
                }),
          }}
        >
          {children !== undefined ? (
            children
          ) : content === undefined ? (
            <p className="my-0 whitespace-pre-wrap">{legacyBody ?? ""}</p>
          ) : (
            <LetterBlocks blocks={content.blocks} imageUrls={imageUrls} />
          )}
        </div>
      </article>
    </div>
  );
}
