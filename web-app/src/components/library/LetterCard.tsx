import type { ReactNode } from "react";
import { Link } from "react-router";
import { stationeryUrl } from "../../letter/layout";
import type { Folder, LetterSummary } from "../../models/library";
import { cx, FOCUS_RING } from "../ui/classes";
import { Menu, type MenuItem } from "../ui/Menu";
import { relativeTime, type ShareBadge } from "./badges";
import { ShareBadgeLabel } from "./ShareBadgeLabel";

export interface LetterCardProps {
  letter: LetterSummary;
  badge: ShareBadge;
  folders: Folder[];
  onMove: (folderId: string | null) => void;
  sortBy: "edited" | "created";
}

/** One letter in the library: its stationery as a thumbnail, title, preview, time and share badge. */
export function LetterCard({ letter, badge, folders, onMove, sortBy }: LetterCardProps): ReactNode {
  const title = letter.title.length > 0 ? letter.title : "Untitled letter";
  const moves: MenuItem[] = [
    ...folders
      .filter((folder) => folder.id !== letter.folderId)
      .map((folder) => ({
        label: folder.name,
        onSelect: () => {
          onMove(folder.id);
        },
      })),
    ...(letter.folderId === undefined
      ? []
      : [
          {
            label: "Unfiled",
            onSelect: () => {
              onMove(null);
            },
          },
        ]),
  ];
  const time =
    sortBy === "created"
      ? `Created ${relativeTime(letter.createdTimestamp)}`
      : `Edited ${relativeTime(letter.lastModifiedTimestamp)}`;
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm">
      <Link
        to={`/write/${encodeURIComponent(letter.id)}`}
        className={cx("flex flex-1 flex-col", FOCUS_RING)}
      >
        <div
          aria-hidden="true"
          className="h-32 bg-paper bg-cover bg-center"
          style={
            letter.stationeryKey === undefined
              ? undefined
              : { backgroundImage: `url("${stationeryUrl(letter.stationeryKey)}")` }
          }
        />
        <div className="flex flex-1 flex-col gap-2 p-4">
          <h2 className="text-lg font-bold break-words">{title}</h2>
          <p className="line-clamp-3 text-ink/80">{letter.preview}</p>
          <p className="mt-auto text-sm text-ink/70">{time}</p>
        </div>
      </Link>
      <div className="flex items-center justify-between gap-2 border-t border-ink/10 px-4 py-2">
        <ShareBadgeLabel badge={badge} />
        {moves.length === 0 ? null : (
          <Menu label={`Move ${title} to`} trigger="Move to" items={moves} />
        )}
      </div>
    </article>
  );
}
