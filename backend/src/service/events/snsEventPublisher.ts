import { PublishCommand, SNSClient } from "@aws-sdk/client-sns";
import type { EventPublisher } from "./eventPublisher";

/** Publishes events to the stage's topic, which feeds the notifications queue. */
export function createSnsEventPublisher(
  topicArn: string,
  client: SNSClient = new SNSClient({}),
): EventPublisher {
  return {
    async publish(event) {
      await client.send(
        new PublishCommand({
          TopicArn: topicArn,
          Message: JSON.stringify(event),
          MessageAttributes: { type: { DataType: "String", StringValue: event.type } },
        }),
      );
    },
    status: () => Promise.resolve({ available: true, detail: `SNS topic ${topicArn}.` }),
  };
}
