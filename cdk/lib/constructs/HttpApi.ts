import { RemovalPolicy } from "aws-cdk-lib";
import {
  CorsHttpMethod,
  HttpApi as HttpApiV2,
  type CfnStage,
  type IHttpRouteAuthorizer,
} from "aws-cdk-lib/aws-apigatewayv2";
import { HttpUserPoolAuthorizer } from "aws-cdk-lib/aws-apigatewayv2-authorizers";
import type { IUserPool, IUserPoolClient } from "aws-cdk-lib/aws-cognito";
import { LogGroup, RetentionDays } from "aws-cdk-lib/aws-logs";
import { Construct } from "constructs";
import { resourceName, type StageName } from "../config";
import { Alarm, ALARM_PERIOD } from "./Alarm";

export interface HttpApiProps {
  stage: StageName;
  /** Web origins allowed by CORS: the stage's site URLs. */
  allowOrigins: string[];
  /** The stage pool and the clients whose ID tokens the authorizer accepts. */
  userPool?: { pool: IUserPool; clients: IUserPoolClient[] };
}

/** JSON access log fields, one line per request. */
export const ACCESS_LOG_FORMAT = JSON.stringify({
  requestId: "$context.requestId",
  routeKey: "$context.routeKey",
  status: "$context.status",
  latencyMs: "$context.responseLatency",
  integrationError: "$context.integrationErrorMessage",
  sourceIp: "$context.identity.sourceIp",
  time: "$context.requestTime",
});

/**
 * The project HTTP API (docs/standards/aws.md section 6): CORS for the stage's
 * web origins, JSON access logs, and default throttling of 20 requests per
 * second with a burst of 40.
 */
export class HttpApi extends Construct {
  readonly api: HttpApiV2;
  /** The JWT authorizer of every route above PUBLIC; absent without a user pool. */
  readonly authorizer: IHttpRouteAuthorizer | undefined;

  constructor(scope: Construct, id: string, props: HttpApiProps) {
    super(scope, id);
    this.api = new HttpApiV2(this, "Api", {
      apiName: resourceName("Api", props.stage),
      corsPreflight: {
        allowOrigins: props.allowOrigins,
        allowMethods: [
          CorsHttpMethod.GET,
          CorsHttpMethod.POST,
          CorsHttpMethod.PUT,
          CorsHttpMethod.PATCH,
          CorsHttpMethod.DELETE,
          CorsHttpMethod.OPTIONS,
        ],
        allowHeaders: ["authorization", "content-type"],
      },
    });
    const accessLogs = new LogGroup(this, "AccessLogs", {
      logGroupName: `/aws/apigateway/${resourceName("Api", props.stage)}`,
      retention: RetentionDays.TWO_WEEKS,
      removalPolicy: RemovalPolicy.DESTROY,
    });
    const stage = this.api.defaultStage?.node.defaultChild as CfnStage;
    stage.accessLogSettings = { destinationArn: accessLogs.logGroupArn, format: ACCESS_LOG_FORMAT };
    stage.defaultRouteSettings = { throttlingRateLimit: 20, throttlingBurstLimit: 40 };
    this.authorizer =
      props.userPool === undefined
        ? undefined
        : new HttpUserPoolAuthorizer("Cognito", props.userPool.pool, {
            authorizerName: resourceName("Cognito", props.stage),
            userPoolClients: props.userPool.clients,
            identitySource: ["$request.header.Authorization"],
          });
    new Alarm(this, "ServerErrors", {
      stage: props.stage,
      name: "Api5xx",
      description: "HTTP API 5xx responses above 5 in 5 minutes.",
      metric: this.api.metricServerError({ period: ALARM_PERIOD, statistic: "Sum" }),
      threshold: 5,
    });
  }

  /** The API's base URL, without a trailing slash. */
  get url(): string {
    return this.api.apiEndpoint;
  }
}
