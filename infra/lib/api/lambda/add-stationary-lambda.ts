import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import path = require('path');

export interface AddStationaryLambdaProps {
    stationaryTable: ddb.Table
}
export class AddStationaryLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: AddStationaryLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../../backend-service')),
      handler: "controller/stationary-controller.addStationaryHandler",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "STATIONARY_TABLE_NAME": props.stationaryTable.tableName
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "AddStationaryLambda",
      description: "Adds stationary given a stationary object"
    });

    props.stationaryTable.grantReadWriteData(this);
  }
}