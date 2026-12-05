import { useState, type ReactNode } from "react";
import { BrandBoard } from "../components/art/BrandBoard";
import { LetterSurface } from "../components/letter/LetterSurface";
import { Button } from "../components/ui/Button";
import { Checkbox } from "../components/ui/Checkbox";
import { Dialog } from "../components/ui/Dialog";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { IconButton } from "../components/ui/IconButton";
import { PenIcon } from "../components/ui/icons";
import { Menu } from "../components/ui/Menu";
import { Select } from "../components/ui/Select";
import { Sheet } from "../components/ui/Sheet";
import { Skeleton } from "../components/ui/Skeleton";
import { Spinner } from "../components/ui/Spinner";
import { Switch } from "../components/ui/Switch";
import { Tabs } from "../components/ui/Tabs";
import { TextField } from "../components/ui/TextField";
import { useToast } from "../components/ui/Toast";
import { Tooltip } from "../components/ui/Tooltip";
import { EXAMPLE_LETTERS } from "../content/exampleLetters";

function Section({ title, children }: { title: string; children: ReactNode }): ReactNode {
  return (
    <section className="flex flex-col gap-3 rounded-panel bg-white p-6 shadow-soft">
      <h2 className="text-2xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/**
 * `/gallery`, in development builds only: every design-system component in each
 * state, which the functional tier checks with axe (leg WEB-1).
 */
export function GalleryPage(): ReactNode {
  const notify = useToast();
  const [dialog, setDialog] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [on, setOn] = useState(true);
  const [tab, setTab] = useState("drafts");
  const [chosen, setChosen] = useState("none");
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
      <h1 className="text-4xl font-semibold">Component gallery</h1>
      <BrandBoard />
      <Section title="Buttons">
        <div className="flex flex-wrap gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Delete</Button>
          <Button busy>Saving</Button>
          <IconButton label="Write a letter" icon={<PenIcon />} />
          <Tooltip text="Starts a new letter">
            {(described) => (
              <Button {...described} variant="secondary">
                With tooltip
              </Button>
            )}
          </Tooltip>
        </div>
      </Section>
      <Section title="Fields">
        <TextField label="Email" type="email" autoComplete="email" />
        <TextField
          label="Password"
          type="password"
          revealable
          hint="At least 8 characters with a lowercase letter, an uppercase letter and a digit."
        />
        <TextField label="Title" error="Give the letter a title." />
        <Select
          label="Folder"
          value={chosen}
          onChange={(event) => {
            setChosen(event.target.value);
          }}
          options={[
            { value: "none", label: "No folder" },
            { value: "family", label: "Family" },
          ]}
        />
        <Checkbox label="Notify them by email" defaultChecked />
        <Switch label="Weekly statistics email" checked={on} onChange={setOn} />
      </Section>
      <Section title="Navigation">
        <Tabs
          label="Letters"
          selected={tab}
          onSelect={setTab}
          tabs={[
            { id: "drafts", label: "Drafts", panel: <p>Drafts appear here.</p> },
            { id: "shared", label: "Shared", panel: <p>Shared letters appear here.</p> },
          ]}
        />
        <Menu
          label="Letter actions"
          items={[
            { label: "Move to folder", onSelect: () => undefined },
            { label: "Delete", onSelect: () => undefined, tone: "danger" },
          ]}
        />
      </Section>
      <Section title="Overlays">
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => {
              setDialog(true);
            }}
          >
            Open dialog
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setSheet(true);
            }}
          >
            Open sheet
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              notify("Letter saved.", "success");
            }}
          >
            Show toast
          </Button>
        </div>
        <Dialog
          open={dialog}
          title="Delete this letter?"
          onClose={() => {
            setDialog(false);
          }}
          footer={
            <Button
              variant="danger"
              onClick={() => {
                setDialog(false);
              }}
            >
              Delete
            </Button>
          }
        >
          <p>The letter is deleted for you and anyone you shared it with.</p>
        </Dialog>
        <Sheet
          open={sheet}
          title="Stationery and font"
          onClose={() => {
            setSheet(false);
          }}
        >
          <p>Choose stationery and a font.</p>
        </Sheet>
      </Section>
      <Section title="Letters">
        {EXAMPLE_LETTERS.map((letter) => (
          <LetterSurface
            key={letter.id}
            label={letter.label}
            font={letter.font}
            stationeryKey={letter.stationeryKey}
            content={letter.content}
          />
        ))}
        <LetterSurface
          label="Example legacy letter in plain text"
          font="Snell Roundhand, cursive"
          legacyBody={"Dear friend,\n\nThis letter was written before rich text.\n\nYours"}
        />
      </Section>
      <Section title="Status">
        <Spinner />
        <Skeleton className="h-6 w-1/2" />
        <EmptyState
          title="No letters yet"
          message="Letters you write appear here."
          action={<Button>Write a letter</Button>}
        />
        <ErrorState message="Your letters could not be loaded." onRetry={() => undefined} />
      </Section>
    </div>
  );
}
