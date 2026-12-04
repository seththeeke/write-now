import type { ReactNode } from "react";
import type { Question } from "../../content/faq";

/** Questions as native disclosure widgets, which work without script and with every keyboard. */
export function FaqList({ questions }: { questions: readonly Question[] }): ReactNode {
  return (
    <div className="flex flex-col gap-3">
      {questions.map((item) => (
        <details key={item.id} id={item.id} className="rounded-2xl bg-white p-5">
          <summary className="min-h-11 cursor-pointer text-lg font-semibold">
            {item.question}
          </summary>
          <p className="mt-3">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
