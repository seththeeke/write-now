import * as cdk from '@aws-cdk/core';
import * as apigateway from '@aws-cdk/aws-apigateway';
import * as ddb from '@aws-cdk/aws-dynamodb';
import { GetLetterLambda } from './lambda/get-letter-lambda';

export interface PublicApiGatewayProps {
    documentTable: ddb.Table
}
export class PublicApiGateway extends cdk.Construct {
    publicApiGateway: apigateway.RestApi;

    constructor(scope: cdk.Construct, id: string, props: PublicApiGatewayProps) {
        super(scope, id);  

        this.publicApiGateway = new apigateway.RestApi(this, "PublicApi", {
            restApiName: "WriteNowPublicBackendAPI",
            defaultCorsPreflightOptions: {
                allowOrigins: ["*"],
                allowMethods: ["*"],
                allowHeaders: ["*"],
                allowCredentials: true
            }
        });
        this.publicApiGateway.root.addMethod('ANY');
        const documentsResource = this.publicApiGateway.root.addResource('public-documents');

        const getLetterLambda = new GetLetterLambda(this, "GetLetterLambda", {
            documentTable: props.documentTable
        });
        const getLetterLambdaIntegration = new apigateway.LambdaIntegration(getLetterLambda);
        documentsResource.addMethod('GET', getLetterLambdaIntegration);
    }
}