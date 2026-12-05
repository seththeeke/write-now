import type { DomainEvent } from "../../models/events";

/**
 * The events capability (docs/specs/03-backend.md sections 2.6 and 6): SNS in the
 * stages, in-process dispatch to the notifications controller locally, and a
 * recording publisher for tests.
 */
export interface EventPublisher {
  publish(event: DomainEvent): Promise<void>;
  status(): Promise<{ available: boolean; detail: string }>;
}

/** For roots that build the letter services but never share, such as the public bundle. */
export const NO_EVENTS: EventPublisher = {
  publish: () => Promise.reject(new Error("This bundle publishes no events.")),
  status: () => Promise.resolve({ available: false, detail: "Publishes no events." }),
};

/** Keeps what it was asked to publish, for tests and the `recording` setting. */
export function createRecordingPublisher(): EventPublisher & { published: DomainEvent[] } {
  const published: DomainEvent[] = [];
  return {
    published,
    publish: (event) => {
      published.push(structuredClone(event));
      return Promise.resolve();
    },
    status: () => Promise.resolve({ available: true, detail: "Records events in memory." }),
  };
}

/**
 * Hands each event to a handler in the same process, after the current request,
 * as the queue would; a failed handling is logged by the handler, not the caller.
 */
export function createInProcessPublisher(
  handle: (event: DomainEvent) => Promise<void>,
  onError: (event: DomainEvent, error: unknown) => void,
): EventPublisher & { settled(): Promise<void> } {
  let pending: Promise<void> = Promise.resolve();
  return {
    publish: (event) => {
      pending = pending
        .then(() => handle(structuredClone(event)))
        .catch((error: unknown) => {
          onError(event, error);
        });
      return Promise.resolve();
    },
    settled: () => pending,
    status: () =>
      Promise.resolve({
        available: true,
        detail: "Dispatches events to the notifications controller in process.",
      }),
  };
}
