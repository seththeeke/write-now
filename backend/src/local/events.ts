import type { Logger } from "../logger";
import type { DomainEvent } from "../models/events";
import {
  createInProcessPublisher,
  createRecordingPublisher,
  type EventPublisher,
} from "../service/events/eventPublisher";
import { createSnsEventPublisher } from "../service/events/snsEventPublisher";
import type { Capabilities } from "./settings";

/** The Test stage's topic name; the SNS client resolves it in the profile's account. */
export const TEST_EVENTS_TOPIC = "WriteNow-Events-Test";

export interface LocalEvents {
  publisher: EventPublisher;
  /** Resolves once every in-process event so far has been handled. */
  settled: () => Promise<void>;
  describe: string;
}

/** The events capability by setting (docs/specs/03-backend.md section 6). */
export function eventsFor(
  choice: Capabilities["events"],
  handle: (event: DomainEvent) => Promise<void>,
  log: Logger,
): LocalEvents {
  if (choice === "recording") {
    return {
      publisher: createRecordingPublisher(),
      settled: () => Promise.resolve(),
      describe: "Records events in memory without sending them.",
    };
  }
  if (choice === "sns") {
    return {
      publisher: createSnsEventPublisher(TEST_EVENTS_TOPIC),
      settled: () => Promise.resolve(),
      describe: "Publishes to the Test stage's events topic with the project profile.",
    };
  }
  const inprocess = createInProcessPublisher(handle, (event, error) => {
    log.error("notification failed", { eventType: event.type, error });
  });
  return {
    publisher: inprocess,
    settled: () => inprocess.settled(),
    describe: "Dispatches events to the notifications controller in process.",
  };
}
