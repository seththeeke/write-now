import { CustomResource, Duration } from "aws-cdk-lib";
import { Provider } from "aws-cdk-lib/custom-resources";
import { Construct } from "constructs";
import type { StageName } from "../config";
import { acknowledge } from "../nag";
import { Function } from "./Function";
import type { Table } from "./Table";

export interface CatalogWriterProps {
  stage: StageName;
  table: Table;
  /** Changes whenever the catalog data changes, so the resource updates and rewrites. */
  version: string;
}

/**
 * Writes the stationery catalog to the stage's stationery table on deploy
 * (docs/specs/03-backend.md section 2.4 rule 2) through a custom resource whose
 * handler is a backend controller. It upserts and never deletes.
 */
export class CatalogWriter extends Construct {
  readonly handler: Function;

  constructor(scope: Construct, id: string, props: CatalogWriterProps) {
    super(scope, id);
    this.handler = new Function(this, "Handler", {
      stage: props.stage,
      name: "StationeryCatalog",
      entry: "controller/custom-resource/stationeryCatalogHandler.ts",
      description: "Writes the stationery catalog to the stationery table on deploy",
      timeout: Duration.minutes(2),
      environment: { STATIONERY_TABLE: props.table.tableName },
    });
    props.table.grantData(this.handler.function);
    const provider = new Provider(this, "Provider", { onEventHandler: this.handler.function });
    new CustomResource(this, "Catalog", {
      serviceToken: provider.serviceToken,
      properties: { version: props.version },
    });
    acknowledge(provider, [
      {
        id: "AwsSolutions-L1",
        reason:
          "The custom resource provider framework Lambda is managed by aws-cdk-lib, which sets its runtime.",
      },
      {
        id: "AwsSolutions-IAM4",
        reason:
          "The provider framework Lambda uses the AWS managed basic execution policy that aws-cdk-lib attaches.",
      },
      {
        id: "AwsSolutions-IAM5",
        reason:
          "aws-cdk-lib grants the provider framework invoke on the handler's versions and aliases (`:*`).",
      },
    ]);
  }
}
