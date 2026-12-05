import { useState, type ReactNode, type SubmitEvent } from "react";
import { Link } from "react-router";
import { Button } from "../../components/ui/Button";
import { cx, FOCUS_RING } from "../../components/ui/classes";
import { Spinner } from "../../components/ui/Spinner";
import { TextField } from "../../components/ui/TextField";
import { useImportPhoto } from "../../hooks/useImport";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useSession } from "../../hooks/useSession";
import { PageTop } from "../../components/workspace/PageTop";
import { LOW_CONFIDENCE, type ImportResult } from "../../models/importing";

const LINK = cx("rounded-full bg-primary px-5 py-3 font-semibold text-white", FOCUS_RING);

/** `/import` (docs/specs/04-web-app.md leg WEB-9): a photo of a paper letter becomes a draft. */
export function ImportPage(): ReactNode {
  usePageMeta({
    title: "Import a letter",
    description: "Turn a photo of a paper letter into a WriteNow letter.",
  });
  const session = useSession();
  if (session.status !== "signedIn") return <Spinner label="Loading your account" />;
  return (
    <div>
      <PageTop title="Import a letter" />
      <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6 sm:px-6">
        {session.me.tier === "PREMIUM" ? <ImportForm /> : <PremiumNotice />}
      </div>
    </div>
  );
}

function PremiumNotice(): ReactNode {
  return (
    <section className="rounded-2xl bg-white p-6">
      <h2 className="text-2xl font-bold">Photo import is part of Premium</h2>
      <p className="mt-2">
        Premium turns a photo of a paper letter into a letter you can edit and share.
      </p>
      <Link to="/pricing" className={cx("mt-4 inline-block", LINK)}>
        See Premium
      </Link>
    </section>
  );
}

function ImportForm(): ReactNode {
  const importing = useImportPhoto();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (file === null) return;
    importing.mutate(
      { file, title: title.trim(), onProgress: setProgress },
      {
        onSettled: () => {
          setProgress(null);
        },
      },
    );
  };
  if (importing.data !== undefined) return <ImportedNotice result={importing.data} />;
  const uploading = progress !== null && progress < 1;
  return (
    <form className="flex flex-col gap-4 rounded-2xl bg-white p-6" onSubmit={submit}>
      <p>
        Take a clear photo of the letter in good light, flat and filling the frame. JPEG, PNG and
        HEIC work.
      </p>
      <TextField
        label="Title"
        value={title}
        maxLength={200}
        onChange={(event) => {
          setTitle(event.target.value);
        }}
      />
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Photo of the letter</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/heic,image/heif"
          className={cx("min-h-11", FOCUS_RING)}
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
          }}
        />
      </label>
      {importing.isPending ? (
        uploading ? (
          <div className="flex flex-col gap-1">
            <span id="import-progress">Uploading the photo</span>
            <progress
              aria-labelledby="import-progress"
              max={1}
              value={progress}
              className="w-full"
            />
          </div>
        ) : (
          <p role="status">Reading your letter. This takes a few seconds.</p>
        )
      ) : null}
      {importing.isError ? (
        <p role="alert" className="text-danger">
          {importing.error.message}
        </p>
      ) : null}
      <Button type="submit" disabled={file === null} busy={importing.isPending}>
        Import
      </Button>
    </form>
  );
}

function ImportedNotice({ result }: { result: ImportResult }): ReactNode {
  const percent = Math.round(result.confidence);
  return (
    <section className="rounded-2xl bg-white p-6" aria-labelledby="imported-heading">
      <h2 id="imported-heading" className="text-2xl font-bold">
        Your letter is ready
      </h2>
      <p role="status" className="mt-2">
        {result.confidence < LOW_CONFIDENCE
          ? `We read this letter with ${String(percent)}% confidence, so some words may be wrong. Read it closely and fix anything we missed.`
          : `We read this letter with ${String(percent)}% confidence. Read it through before you share it.`}
      </p>
      <Link to={`/write/${result.letter.id}`} className={cx("mt-4 inline-block", LINK)}>
        Open the letter
      </Link>
    </section>
  );
}
