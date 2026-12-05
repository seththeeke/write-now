import { useState, type ReactNode, type SubmitEvent } from "react";
import { useSendContact } from "../../hooks/useMarketing";
import { ContactRequestSchema } from "../../models/marketing";
import { Button } from "../ui/Button";
import { TextField } from "../ui/TextField";

const PREMIUM_MESSAGE = "I would like to request Premium access.";

/**
 * The contact form (docs/specs/04-web-app.md section 2.1 rule 4): it posts to the
 * API and confirms on the page, never opening an email client. `website` is a
 * honeypot hidden from people and assistive technology.
 */
export function ContactForm({ topic }: { topic: string | null }): ReactNode {
  const send = useSendContact();
  const [error, setError] = useState<string | undefined>(undefined);
  const onSubmit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const parsed = ContactRequestSchema.safeParse({
      name: data.get("name"),
      email: data.get("email"),
      message: data.get("message"),
      website: data.get("website") ?? "",
    });
    if (!parsed.success) {
      setError("Enter your name, a valid email address and a message of up to 2,000 characters.");
      return;
    }
    setError(undefined);
    send.mutate(parsed.data);
  };
  if (send.isSuccess) {
    return (
      <p role="status" className="rounded-panel bg-white p-8 text-lg shadow-soft">
        Thank you. Your message is on its way, and we reply by email.
      </p>
    );
  }
  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-5 rounded-panel bg-white p-8 shadow-lift"
    >
      <TextField label="Name" name="name" autoComplete="name" required maxLength={100} />
      <TextField label="Email" name="email" type="email" autoComplete="email" required />
      <div className="flex flex-col gap-1">
        <label htmlFor="contact-message" className="font-semibold">
          Message
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          maxLength={2000}
          rows={6}
          defaultValue={topic === "premium" ? PREMIUM_MESSAGE : ""}
          className="rounded-control border border-rose p-4 shadow-soft hover:border-primary/40 focus-visible:outline-3 focus-visible:outline-primary"
        />
      </div>
      <div aria-hidden="true" className="hidden">
        <label htmlFor="contact-website">Website</label>
        <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {error === undefined && !send.isError ? null : (
        <p role="alert" className="font-semibold text-danger">
          {error ?? "Your message could not be sent. Try again in a few minutes."}
        </p>
      )}
      <Button type="submit" busy={send.isPending} className="self-start">
        Send message
      </Button>
    </form>
  );
}
