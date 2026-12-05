import { useState, type ReactNode } from "react";
import type { LetterContent } from "../../models/letter";
import { Sheet } from "../ui/Sheet";
import { Tabs } from "../ui/Tabs";
import { FontPicker } from "./FontPicker";
import { StationeryPicker } from "./StationeryPicker";

export interface StylePanelProps {
  open: boolean;
  onClose: () => void;
  stationeryKey: string | undefined;
  fontFamily: string;
  /** Its first line previews each font. */
  content: LetterContent;
  onStationery: (key: string | undefined) => void;
  onFont: (family: string) => void;
}

/** Stationery and letter font in tabs, in a side sheet (docs/specs/04-web-app.md section 2.5 rule 4). */
export function StylePanel(props: StylePanelProps): ReactNode {
  const [tab, setTab] = useState("stationery");
  const sample =
    props.content.blocks.flatMap((block) =>
      block.type === "paragraph" ? [block.runs.map((run) => run.text).join("")] : [],
    )[0] ?? "";
  return (
    <Sheet open={props.open} title="Stationery and font" onClose={props.onClose}>
      <Tabs
        label="Letter style"
        selected={tab}
        onSelect={setTab}
        tabs={[
          {
            id: "stationery",
            label: "Stationery",
            panel: <StationeryPicker selected={props.stationeryKey} onPick={props.onStationery} />,
          },
          {
            id: "font",
            label: "Font",
            panel: <FontPicker selected={props.fontFamily} sample={sample} onPick={props.onFont} />,
          },
        ]}
      />
    </Sheet>
  );
}
