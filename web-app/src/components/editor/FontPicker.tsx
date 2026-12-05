import { useEffect, useRef, type ReactNode } from "react";
import { sharedFontLoader } from "../../hooks/useLetterFonts";
import { useFontCatalog } from "../../hooks/useLetterEditing";
import { fontFamilyCss } from "../../letter/fonts";
import type { Font } from "../../models/editor";
import { cx, FOCUS_RING } from "../ui/classes";
import { ErrorState } from "../ui/ErrorState";
import { Spinner } from "../ui/Spinner";

/** A font's preview, whose file loads only once it scrolls into view (section 2.11 rule 2). */
function FontOption({
  font,
  sample,
  selected,
  onPick,
}: {
  font: Font;
  sample: string;
  selected: boolean;
  onPick: () => void;
}): ReactNode {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = button.current;
    if (element === null) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      void sharedFontLoader().load(font.family);
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        void sharedFontLoader().load(font.family);
        observer.disconnect();
      }
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [font.family]);
  return (
    <button
      ref={button}
      type="button"
      aria-pressed={selected}
      onClick={onPick}
      className={cx(
        "flex flex-col rounded-lg border px-3 py-2 text-left",
        FOCUS_RING,
        selected ? "border-primary bg-primary/5" : "border-ink/20",
      )}
    >
      <span className="text-sm text-ink/70">{font.family}</span>
      <span className="truncate text-2xl" style={{ fontFamily: fontFamilyCss(font.family) }}>
        {sample}
      </span>
    </button>
  );
}

export interface FontPickerProps {
  selected: string;
  /** The letter's first line, previewed in each font. */
  sample: string;
  onPick: (family: string) => void;
}

/** The letter font (docs/specs/04-web-app.md section 2.5 rule 4). */
export function FontPicker({ selected, sample, onPick }: FontPickerProps): ReactNode {
  const fonts = useFontCatalog();
  if (fonts.isError) {
    return (
      <ErrorState
        message="We could not load the fonts."
        onRetry={() => {
          void fonts.refetch();
        }}
      />
    );
  }
  if (fonts.isPending) return <Spinner label="Loading fonts" />;
  return (
    <div className="flex flex-col gap-2">
      {fonts.data.fonts.map((font) => (
        <FontOption
          key={font.family}
          font={font}
          sample={sample.length > 0 ? sample : "Dear friend,"}
          selected={selected === font.family}
          onPick={() => {
            onPick(font.family);
          }}
        />
      ))}
    </div>
  );
}
