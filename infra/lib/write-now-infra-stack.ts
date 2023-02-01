import * as cdk from '@aws-cdk/core';
import { PostAuthenticationLambda } from './authentication/post-authentication-lambda';
import { PreTokenGenerationLambda } from './authentication/pre-token-generation-lambda';
import { PostConfirmationLambda } from './authentication/post-confirmation-handler-lambda';
import { Storage } from './storage/storage';
import { AuthorizedApiGateway } from './api/authorized-api-gateway';
import { PublicApiGateway } from './api/public-api-gateway';
import { EventProcessing } from './event-processing/event-processing';

export class WriteNowInfraStack extends cdk.Stack {
  constructor(scope: cdk.Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);
    const tables = new Storage(this);

    new PostConfirmationLambda(this, "PostConfirmationLambda", {accountTable: tables.accountTable, documentTable: tables.documentTable});
    new PostAuthenticationLambda(this, "PostAuthenticationLambda", {accountTable: tables.accountTable});
    new PreTokenGenerationLambda(this, "PreTokenGenerationLambda", {accountTable: tables.accountTable});

    new AuthorizedApiGateway(this, "AuthorizedApiGateway", {
      documentTable: tables.documentTable,
      stationaryTable: tables.stationaryTable,
      userPoolArn: "arn:aws:cognito-idp:us-east-1:036186083327:userpool/us-east-1_EPB1LcOrg",
      accountsTable: tables.accountTable,
      importLetterBucket: tables.importLetterBucket,
      scheduledUpdateTable: tables.scheduledUpdateTable
    });

    new PublicApiGateway(this, "PublicApiGateway", {
      documentTable: tables.documentTable,
    });

    new EventProcessing(this, "EventProcessing", {
      documentTable: tables.documentTable,
      qrCodeBucket: tables.qrCodeBucket,
      accountsTable: tables.accountTable,
      scheduledUpdatesTable: tables.scheduledUpdateTable
    });
  }
}
