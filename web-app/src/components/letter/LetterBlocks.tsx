import type { ReactNode } from "react";
import { ALIGN_CLASS } from "../../letter/layout";
import type { Block, Image } from "../../models/letter";
import { cx } from "../ui/classes";
import { Runs } from "./RunText";

const IMAGE_WIDTHS: Readonly<Record<Image["size"], string>> = {
  SMALL: "w-1/3",
  MEDIUM: "w-2/3",
  FULL: "w-full",
};

export interface LetterBlocksProps {
  blocks: readonly Block[];
  /** Presigned URLs of the letter's images by attachment id. */
  imageUrls: Readonly<Record<string, string>>;
}

function LetterImage({ block, url }: { block: Image; url: string | undefined }): ReactNode {
  return (
    <figure className={cx("mx-auto my-4", IMAGE_WIDTHS[block.size])}>
      {url === undefined ? (
        <div className="flex aspect-4/3 items-center justify-center rounded bg-ink/10 p-4 text-base">
          {block.alt.length > 0 ? block.alt : "Image not available"}
        </div>
      ) : (
        <img src={url} alt={block.alt} className="w-full rounded" />
      )}
    </figure>
  );
}

/** Every node of `LetterContent` version 1 (docs/specs/03-backend.md section 2.3). */
export function LetterBlocks({ blocks, imageUrls }: LetterBlocksProps): ReactNode {
  return blocks.map((block, index) => {
    switch (block.type) {
      case "paragraph":
        return (
          <p key={index} className={cx("my-0 min-h-[1.5em]", ALIGN_CLASS[block.align])}>
            <Runs runs={block.runs} />
          </p>
        );
      case "heading": {
        const Tag = block.level === 1 ? "h2" : "h3";
        return (
          <Tag
            key={index}
            className={cx(
              "my-2",
              block.level === 1 ? "text-[1.6em]" : "text-[1.3em]",
              ALIGN_CLASS[block.align],
            )}
          >
            <Runs runs={block.runs} />
          </Tag>
        );
      }
      case "list": {
        const Tag = block.style === "BULLET" ? "ul" : "ol";
        return (
          <Tag
            key={index}
            className={cx("my-2 pl-10", block.style === "BULLET" ? "list-disc" : "list-decimal")}
          >
            {block.items.map((item, position) => (
              <li key={position}>
                <Runs runs={item} />
              </li>
            ))}
          </Tag>
        );
      }
      case "closing":
        return (
          <p key={index} className="mt-8 mb-0 text-right" data-block="closing">
            <Runs runs={block.runs} />
          </p>
        );
      case "image":
        return <LetterImage key={index} block={block} url={imageUrls[block.attachmentId]} />;
    }
  });
}
