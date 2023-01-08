import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import * as sns from '@aws-cdk/aws-sns';
import * as lambdaEventSource from '@aws-cdk/aws-lambda-event-sources';
import path = require('path');

export interface DocumentEventDistributorLambdaProps {
  documentTable: ddb.Table;
  documentTopic: sns.Topic;
}
export class DocumentEventDistributorLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: DocumentEventDistributorLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../../backend-service')),
      handler: "controller/document-processing-controller.handleDocumentEvent",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "DOCUMENT_TABLE_NAME": props.documentTable.tableName,
        "DOCUMENT_TOPIC_ARN": props.documentTopic.topicArn
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "DocumentEventDistributorLambda",
      description: "Distributes the event for a document data change event"
    });

    props.documentTable.grantStreamRead(this);
    props.documentTopic.grantPublish(this);

    const documentTableEventSource = new lambdaEventSource.DynamoEventSource(props.documentTable, {
      startingPosition: lambda.StartingPosition.LATEST,
      batchSize: 1,
      bisectBatchOnError: true,
      retryAttempts: 10
    });
    this.addEventSource(documentTableEventSource);
  }
}