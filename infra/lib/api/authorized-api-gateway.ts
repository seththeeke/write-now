import * as cdk from '@aws-cdk/core';
import * as apigateway from '@aws-cdk/aws-apigateway';
import * as ddb from '@aws-cdk/aws-dynamodb';
import * as s3 from '@aws-cdk/aws-s3';
import { GetDocumentsLambda } from './lambda/get-documents-lambda';
import { SaveDocumentLambda } from './lambda/save-document-lambda';
import { DeleteDocumentLambda } from './lambda/delete-document-lambda';
import { ShareLetterLambda } from './lambda/share-letter-lambda';
import { GetStationaryLambda } from './lambda/get-stationary-lambda';
import { UnlockLetterLambda } from './lambda/unlock-letter-lambda';
import { UpdateEmailPreferenceLambda } from './lambda/update-email-preference-lambda';
import { GetAccountsLambda } from './lambda/get-accounts-lambda';
import { ImportLetterLambda } from './lambda/import-letter-lambda';
import { AddStationaryLambda } from './lambda/add-stationary-lambda';
import { AddScheduledUpdateLambda } from './lambda/add-scheduled-update-lambda';
import { GetScheduledUpdateLambda } from './lambda/get-scheduled-updates-lambda';
import { DeleteScheduledUpdateLambda } from './lambda/delete-scheduled-update-lambda';

export interface AuthorizedApiGatewayProps {
    userPoolArn: string;
    documentTable: ddb.Table;
    stationaryTable: ddb.Table;
    accountsTable: ddb.Table;
    importLetterBucket: s3.Bucket;
    scheduledUpdateTable: ddb.Table;
}
export class AuthorizedApiGateway extends cdk.Construct {
    authorizedAPIGateway: apigateway.RestApi;

    constructor(scope: cdk.Construct, id: string, props: AuthorizedApiGatewayProps) {
        super(scope, id);  

        this.authorizedAPIGateway = new apigateway.RestApi(this, "CognitoProtectedApi", {
            restApiName: "WriteNowBackendAPI",
            defaultCorsPreflightOptions: {
                allowOrigins: ["*"],
                allowMethods: ["*"],
                allowHeaders: ["*"],
                allowCredentials: true
            }
        });
        this.authorizedAPIGateway.root.addMethod('ANY');
        const documentsResource = this.authorizedAPIGateway.root.addResource('documents');
        const shareResource = this.authorizedAPIGateway.root.addResource('share');
        const stationaryResource = this.authorizedAPIGateway.root.addResource('stationaries');
        const unlockLetterResource = this.authorizedAPIGateway.root.addResource('unlock-letter');
        const accountsResource = this.authorizedAPIGateway.root.addResource('accounts');
        const lettersResource = this.authorizedAPIGateway.root.addResource('letters');
        const scheduledUpdatesResource = this.authorizedAPIGateway.root.addResource('scheduled-updates');

        const cognitoAuthorizer = new apigateway.CfnAuthorizer(this, 'CognitoAuthorizer', {
            name: 'CognitoAuthorizer',
            identitySource: 'method.request.header.Authorization',
            providerArns: [props.userPoolArn],
            restApiId: this.authorizedAPIGateway.restApiId,
            type: apigateway.AuthorizationType.COGNITO,
        });

        const getDocumentsLambda = new GetDocumentsLambda(this, "GetDocumentsLambda", {
            documentTable: props.documentTable
        });
        const getDocumentsLambdaIntegration = new apigateway.LambdaIntegration(getDocumentsLambda);
        documentsResource.addMethod('GET', getDocumentsLambdaIntegration, {
            authorizationType: apigateway.AuthorizationType.COGNITO,
            authorizer: {
                authorizerId: cognitoAuthorizer.ref
            }
        });

        const saveDocumentLambda = new SaveDocumentLambda(this, "SaveDocumentLambda", {
            documentTable: props.documentTable
        });
        const saveDocumentLambdaIntegration = new apigateway.LambdaIntegration(saveDocumentLambda);
        documentsResource.addMethod('POST', saveDocumentLambdaIntegration, {
            authorizationType: apigateway.AuthorizationType.COGNITO,
            authorizer: {
                authorizerId: cognitoAuthorizer.ref
            }
        });

        const deleteDocumentLambda = new DeleteDocumentLambda(this, "DeleteDocumentLambda", {
            documentTable: props.documentTable
        });
        const deleteDocumentLambdaIntegration = new apigateway.LambdaIntegration(deleteDocumentLambda);
        documentsResource.addMethod('DELETE', deleteDocumentLambdaIntegration, {
            authorizationType: apigateway.AuthorizationType.COGNITO,
            authorizer: {
                authorizerId: cognitoAuthorizer.ref
            }
        });

        const shareLetterLambda = new ShareLetterLambda(this, "ShareLetterLambda", {
            documentTable: props.documentTable
        });
        const shareLetterLambdaIntegration = new apigateway.LambdaIntegration(shareLetterLambda);
        shareResource.addMethod('POST', shareLetterLambdaIntegration, {
            authorizationType: apigateway.AuthorizationType.COGNITO,
            authorizer: {
                authorizerId: cognitoAuthorizer.ref
            }
        });

        const getStationaryLambda = new GetStationaryLambda(this, "GetStationaryLambda", {
            stationaryTable: props.stationaryTable
        });
        const getStationaryLambdaIntegration = new apigateway.LambdaIntegration(getStationaryLambda);
        stationaryResource.addMethod('GET', getStationaryLambdaIntegration, {
            authorizationType: apigateway.AuthorizationType.COGNITO,
            authorizer: {
                authorizerId: cognitoAuthorizer.ref
            }
        });

        const unlockLetterLambda = new UnlockLetterLambda(this, "UnlockLetterLambda", {
            documentTable: props.documentTable
        });
        const unlockLetterLambdaIntegration = new apigateway.LambdaIntegration(unlockLetterLambda);
        unlockLetterResource.addMethod('POST', unlockLetterLambdaIntegration, {
            authorizationType: apigateway.AuthorizationType.COGNITO,
            authorizer: {
                authorizerId: cognitoAuthorizer.ref
            }
        });

        const getAccountsLambda = new GetAccountsLambda(this, "GetAccountsLambda", {
            accountsTable: props.accountsTable
        });
        const getAccountsLambdaIntegration = new apigateway.LambdaIntegration(getAccountsLambda);
        accountsResource.addMethod('GET', getAccountsLambdaIntegration, {
            authorizationType: apigateway.AuthorizationType.COGNITO,
            authorizer: {
                authorizerId: cognitoAuthorizer.ref
            }
        });

        const updateEmailPreferenceLambda = new UpdateEmailPreferenceLambda(this, "UpdateEmailPreferenceLambda", {
            accountsTable: props.accountsTable
        });
        const updateEmailPreferenceLambdaIntegration = new apigateway.LambdaIntegration(updateEmailPreferenceLambda);
        accountsResource.addMethod('POST', updateEmailPreferenceLambdaIntegration, {
            authorizationType: apigateway.AuthorizationType.COGNITO,
            authorizer: {
                authorizerId: cognitoAuthorizer.ref
            }
        });

        const importLetterLambda = new ImportLetterLambda(this, "ImportLetterLambda", {
            documentTable: props.documentTable,
            importLetterBucket: props.importLetterBucket
        });
        const importLetterLambdaIntegration = new apigateway.LambdaIntegration(importLetterLambda);
        lettersResource.addMethod('PUT', importLetterLambdaIntegration, {
            authorizationType: apigateway.AuthorizationType.COGNITO,
            authorizer: {
                authorizerId: cognitoAuthorizer.ref
            }
        });

        const addScheduledUpdatesLambda = new AddScheduledUpdateLambda(this, "AddScheduledUpdateLambda", {
            documentTable: props.documentTable,
            scheduledUpdateTable: props.scheduledUpdateTable
        });
        const addScheduledUpdatesLambdaIntegration = new apigateway.LambdaIntegration(addScheduledUpdatesLambda);
        scheduledUpdatesResource.addMethod('PUT', addScheduledUpdatesLambdaIntegration, {
            authorizationType: apigateway.AuthorizationType.COGNITO,
            authorizer: {
                authorizerId: cognitoAuthorizer.ref
            }
        });

        const getScheduledUpdatesLambda = new GetScheduledUpdateLambda(this, "GetScheduledUpdateLambda", {
            scheduledUpdateTable: props.scheduledUpdateTable
        });
        const getScheduledUpdatesLambdaIntegration = new apigateway.LambdaIntegration(getScheduledUpdatesLambda);
        scheduledUpdatesResource.addMethod('GET', getScheduledUpdatesLambdaIntegration, {
            authorizationType: apigateway.AuthorizationType.COGNITO,
            authorizer: {
                authorizerId: cognitoAuthorizer.ref
            }
        });

        const deleteScheduledUpdatesLambda = new DeleteScheduledUpdateLambda(this, "DeleteScheduledUpdateLambda", {
            scheduledUpdateTable: props.scheduledUpdateTable
        });
        const deleteScheduledUpdatesLambdaIntegration = new apigateway.LambdaIntegration(deleteScheduledUpdatesLambda);
        scheduledUpdatesResource.addMethod('DELETE', deleteScheduledUpdatesLambdaIntegration, {
            authorizationType: apigateway.AuthorizationType.COGNITO,
            authorizer: {
                authorizerId: cognitoAuthorizer.ref
            }
        });

        const addStationaryLambda = new AddStationaryLambda(this, "AddStationaryLambda", {
            stationaryTable: props.stationaryTable
        });
    }
}