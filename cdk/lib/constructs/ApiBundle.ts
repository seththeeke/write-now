import {
  HttpMethod,
  HttpRoute,
  HttpRouteKey,
  type HttpApi as HttpApiV2,
  type IHttpRouteAuthorizer,
} from "aws-cdk-lib/aws-apigatewayv2";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { Construct } from "constructs";
import { acknowledge } from "../nag";
import { Function, type FunctionProps } from "./Function";

/** One entry of a backend route list (backend/src/controller/web-api/<bundle>/<bundle>Routes.ts). */
export interface BundleRoute {
  readonly method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  readonly path: string;
  readonly minimumTier: "PUBLIC" | "USER" | "ADMIN";
}

export interface ApiBundleProps extends Omit<FunctionProps, "entry"> {
  api: HttpApiV2;
  /** The bundle folder under backend/src/controller/web-api. */
  bundle: string;
  routes: readonly BundleRoute[];
  /** The authorizer of routes above PUBLIC; the backend checks the ADMIN tier itself. */
  authorizer?: IHttpRouteAuthorizer;
}

/**
 * One Lambda per bundle with its routes built from the bundle's route list
 * (docs/standards/aws.md section 6). Each route's construct id is its position,
 * so lists only grow at the end (backend/README.md section 2 rule 4). Routes
 * above PUBLIC use the Cognito JWT authorizer.
 */
export class ApiBundle extends Construct {
  readonly handler: Function;

  constructor(scope: Construct, id: string, props: ApiBundleProps) {
    super(scope, id);
    const { api, bundle, routes, authorizer, ...functionProps } = props;
    this.handler = new Function(this, "Handler", {
      ...functionProps,
      entry: `controller/web-api/${bundle}/handler.ts`,
    });
    const integration = new HttpLambdaIntegration("Integration", this.handler.function);
    routes.forEach((route, index) => {
      const isPublic = route.minimumTier === "PUBLIC";
      if (!isPublic && authorizer === undefined) {
        throw new Error(`${route.method} ${route.path} needs an authorizer.`);
      }
      const httpRoute = new HttpRoute(this, `Route${String(index)}`, {
        httpApi: api,
        routeKey: HttpRouteKey.with(route.path, HttpMethod[route.method]),
        integration,
        ...(isPublic || authorizer === undefined ? {} : { authorizer }),
      });
      if (!isPublic) return;
      acknowledge(httpRoute, [
        {
          id: "AwsSolutions-APIG4",
          reason: `${route.method} ${route.path} is PUBLIC in the ${bundle} route list and serves callers without a token by design.`,
        },
      ]);
    });
  }
}
