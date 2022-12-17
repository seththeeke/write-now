import * as cdk from '@aws-cdk/core';
import { PostAuthenticationLambda } from './authentication/post-authentication-lambda';
import { PreTokenGenerationLambda } from './authentication/pre-token-generation-lambda';
import { PostConfirmationLambda } from './authentication/post-confirmation-handler-lambda';
import { Storage } from './storage/storage';
// import * as sqs from 'aws-cdk-lib/aws-sqs';

export class WriteNowInfraStack extends cdk.Stack {
  constructor(scope: cdk.Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);
    const tables = new Storage(this);

    new PostConfirmationLambda(this, "PostConfirmationLambda", {
      accountTable: tables.accountTable
    });
    new PostAuthenticationLambda(this, "PostAuthenticationLambda");
    new PreTokenGenerationLambda(this, "PreTokenGenerationLambda", {
      accountTable: tables.accountTable
    });

    // The code that defines your stack goes here

    // example resource
    // const queue = new sqs.Queue(this, 'WriteNowInfraQueue', {
    //   visibilityTimeout: cdk.Duration.seconds(300)
    // });
  }
}
