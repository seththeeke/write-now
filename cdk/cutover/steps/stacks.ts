import {
  DeleteStackCommand,
  DescribeStacksCommand,
  GetTemplateCommand,
  ListStackResourcesCommand,
  type StackResourceSummary,
} from "@aws-sdk/client-cloudformation";
import { waitFor, type CutoverContext } from "../context";
import { LEGACY_API_STACK, STATEFUL_STACK } from "../legacy";

export interface Template {
  Resources: Record<
    string,
    { Type: string; DeletionPolicy?: string; Properties?: Record<string, unknown> }
  >;
  [key: string]: unknown;
}

/** A stack's status, or undefined when it does not exist. */
export async function stackStatus(
  context: CutoverContext,
  stack: string,
): Promise<string | undefined> {
  try {
    const result = await context.clients.cloudformation.send(
      new DescribeStacksCommand({ StackName: stack }),
    );
    return result.Stacks?.[0]?.StackStatus;
  } catch (error: unknown) {
    if (error instanceof Error && error.message.includes("does not exist")) return undefined;
    throw error;
  }
}

/** Every resource of a stack, page by page; `DescribeStackResources` stops at 100. */
export async function stackResources(
  context: CutoverContext,
  stack: string,
): Promise<StackResourceSummary[]> {
  const resources: StackResourceSummary[] = [];
  let token: string | undefined;
  do {
    const page = await context.clients.cloudformation.send(
      new ListStackResourcesCommand({
        StackName: stack,
        ...(token === undefined ? {} : { NextToken: token }),
      }),
    );
    resources.push(...(page.StackResourceSummaries ?? []));
    token = page.NextToken;
  } while (token !== undefined);
  return resources;
}

/** The stack's deployed template, as written (CDK writes JSON). */
export async function template(context: CutoverContext, stack: string): Promise<Template> {
  const result = await context.clients.cloudformation.send(
    new GetTemplateCommand({ StackName: stack, TemplateStage: "Original" }),
  );
  return JSON.parse(result.TemplateBody ?? "{}") as Template;
}

/** Each legacy resource's deletion policy in the legacy stack, by physical name. */
export async function deletionPolicies(context: CutoverContext): Promise<Map<string, string>> {
  const deployed = await template(context, LEGACY_API_STACK);
  const policies = new Map<string, string>();
  for (const resource of await stackResources(context, LEGACY_API_STACK)) {
    const declared = deployed.Resources[resource.LogicalResourceId ?? ""];
    if (resource.PhysicalResourceId !== undefined && declared !== undefined) {
      policies.set(resource.PhysicalResourceId, declared.DeletionPolicy ?? "Delete");
    }
  }
  return policies;
}

/** The Prod attachments bucket, whose name holds the account id, read from the stateful stack. */
export async function attachmentsBucket(context: CutoverContext): Promise<string> {
  const bucket = (await stackResources(context, STATEFUL_STACK)).find(
    (resource) =>
      resource.ResourceType === "AWS::S3::Bucket" &&
      (resource.PhysicalResourceId ?? "").startsWith("write-now-attachments-prod-"),
  );
  if (bucket?.PhysicalResourceId === undefined)
    throw new Error("The Prod attachments bucket was not found.");
  return bucket.PhysicalResourceId;
}

/** Deletes a stack and waits; resolves with the final status, `DELETE_COMPLETE` when it is gone. */
export async function deleteStack(
  context: CutoverContext,
  stack: string,
  retain: readonly string[] = [],
): Promise<string> {
  await context.clients.cloudformation.send(
    new DeleteStackCommand({
      StackName: stack,
      ...(retain.length === 0 ? {} : { RetainResources: [...retain] }),
    }),
  );
  let final = "DELETE_IN_PROGRESS";
  await waitFor(context, `${stack} to delete`, async () => {
    final = (await stackStatus(context, stack)) ?? "DELETE_COMPLETE";
    return final !== "DELETE_IN_PROGRESS";
  });
  return final;
}
