import * as cdk from '@aws-cdk/core';
import { PostAuthenticationLambda } from './authentication/post-authentication-lambda';
import { PreTokenGenerationLambda } from './authentication/pre-token-generation-lambda';
import { PostConfirmationLambda } from './authentication/post-confirmation-handler-lambda';
import { Storage } from './storage/storage';

export class WriteNowInfraStack extends cdk.Stack {
  constructor(scope: cdk.Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);
    const tables = new Storage(this);

    new PostConfirmationLambda(this, "PostConfirmationLambda", {accountTable: tables.accountTable});
    new PostAuthenticationLambda(this, "PostAuthenticationLambda", {accountTable: tables.accountTable});
    new PreTokenGenerationLambda(this, "PreTokenGenerationLambda", {accountTable: tables.accountTable});
  }
}
