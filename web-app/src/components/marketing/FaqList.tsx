import type { ReactNode } from "react";
import type { Question } from "../../content/faq";

/** Questions as native disclosure widgets, which work without script and with every keyboard. */
export function FaqList({ questions }: { questions: readonly Question[] }): ReactNode {
  return (
    <div className="flex flex-col gap-3">
      {questions.map((item) => (
        <details
          key={item.id}
          id={item.id}
          className="group rounded-card bg-white p-5 shadow-soft transition-shadow duration-300 open:shadow-lift motion-reduce:transition-none"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
            {item.question}
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blush text-primary transition-transform duration-300 group-open:rotate-45 motion-reduce:transition-none"
            >
              +
            </span>
          </summary>
          <p className="mt-3 leading-relaxed text-muted">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
