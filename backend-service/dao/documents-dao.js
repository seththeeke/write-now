var AWSXRay = require('aws-xray-sdk');
var AWS = AWSXRay.captureAWS(require('aws-sdk'));
AWS.config.update({region: process.env.AWS_REGION});
var ddb = new AWS.DynamoDB({apiVersion: '2012-08-10'});
var s3 = new AWS.S3({apiVersion: '2006-03-01'});
var uuid = require('uuid');
var metricService = require('./../services/metric-service');

module.exports = {
    putDocument: function(id, accountId, sub, receiverEmail, title, createdTimestamp, body, fontFamily, stationaryId, type, sentTimestamp, authorization, lastModifiedTimestamp, shareType, letterCode, lockStatus, imageUrl, notifyReceiver, completedCallback) {
        let documentId = id ? id : uuid.v4();
        let documentUpdateRequest = {
            Item: {
                "id": {
                    S: documentId
                },
                "accountId": {
                    S: accountId
                },
                "authorizationReferenceId": {
                    S: sub
                },
                "title": {
                    S: title
                },
                "body": {
                    S: body
                },
                "fontFamily": {
                    S: fontFamily
                },
                "stationaryId": {
                    S: stationaryId
                },
                "type": {
                    S: type
                },
                "authorization": {
                    S: authorization
                },
                "createdTimestamp": {
                    N: createdTimestamp.toString()
                },
                "sentTimestamp": {
                    N: sentTimestamp.toString()
                },
                "lastModifiedTimestamp": {
                    N: lastModifiedTimestamp.toString()
                }
            },
            TableName: process.env.DOCUMENT_TABLE_NAME
        }
        if (receiverEmail) {
            documentUpdateRequest.Item.receiverEmail = {
                S: receiverEmail.toLowerCase()
            }
        }
        if (shareType) {
            documentUpdateRequest.Item.shareType = {
                S: shareType
            }
        }
        if (letterCode) {
            documentUpdateRequest.Item.letterCode = {
                S: letterCode
            }
        }
        if (lockStatus) {
            documentUpdateRequest.Item.lockStatus = {
                S: lockStatus
            }
        }
        if (imageUrl) {
            documentUpdateRequest.Item.imageUrl = {
                S: imageUrl
            }
        }
        if (notifyReceiver) {
            documentUpdateRequest.Item.notifyReceiver = {
                S: notifyReceiver.toString()
            }
        }
        ddb.putItem(documentUpdateRequest, function(err, data){
            if (err) {
                metricService.createMetric(metricService.DOCUMENT_SAVE_FAILURE, {accountId, documentId});
                console.log("Failed to save document", err, JSON.stringify(documentUpdateRequest));
            }
            completedCallback(documentUpdateRequest);
        });
    },

    getAllDocuments: function(accountId, completedCallback) {
        let getDocumentsParams = {
            TableName: process.env.DOCUMENT_TABLE_NAME,
            IndexName: process.env.ACCOUNT_ID_INDEX_NAME,
            KeyConditionExpression: 'accountId = :accountId',
            ExpressionAttributeValues: {
                ':accountId': { S: accountId }
            }
        }
        ddb.query(getDocumentsParams, function(err, data){
            if (err) {
                console.log("Failed to get user documents", err);
                // log metric unable to fetch documents
                completedCallback({});
            } else {
                const convertedObjects = data.Items.map((item) => AWS.DynamoDB.Converter.unmarshall(item));
                completedCallback(convertedObjects);
            }
        });
    },

    getDocumentById: function(id, completedCallback) {
        let getDocumentsParams = {
            TableName: process.env.DOCUMENT_TABLE_NAME,
            KeyConditionExpression: 'id = :id',
            ExpressionAttributeValues: {
                ':id': { S: id }
            }
        }
        ddb.query(getDocumentsParams, function(err, data){
            if (err) {
                console.log("Failed to find document", err);
                metricService.createMetric(metricService.DOCUMENT_NOT_FOUND_FAILURE, {documentId: id});
                completedCallback("Document Not Found");
            } else {
                const convertedObjects = data.Items.map((item) => AWS.DynamoDB.Converter.unmarshall(item));
                completedCallback(convertedObjects[0]);
            }
        }); 
    },

    getSentDocuments: function(email, completedCallback) {
        let getDocumentsParams = {
            TableName: process.env.DOCUMENT_TABLE_NAME,
            FilterExpression: 'receiverEmail = :receiverEmail AND lockStatus <> :lockStatus',
            ExpressionAttributeValues: {
                ':receiverEmail': { S: email },
                ':lockStatus': { S: "LOCKED" }
            }
        }

        ddb.scan(getDocumentsParams, function(err, data){
            if (err) {
                console.log("Failed to fetch documents received for user", err);
                completedCallback("Documents retrieval error");
            } else {
                const convertedObjects = data.Items.map((item) => AWS.DynamoDB.Converter.unmarshall(item));
                completedCallback(convertedObjects);
            }
        });
    },

    deleteDocumentById: function(accountId, documentId, completedCallback) {
        let deleteParams = {
            Key: {
                "id": {
                    S: documentId
                }
            },
            TableName: process.env.DOCUMENT_TABLE_NAME
        };
        ddb.deleteItem(deleteParams, function(err, data){
            if (err) {
                metricService.createMetric(metricService.DOCUMENT_DELETE_FAILURE, {accountId, documentId});
                console.log("Failed to delete document", err, JSON.stringify(deleteParams));
            }
            completedCallback(data);
        });
    },

    getDocumentForUnlock: function(email, letterCode, completedCallback) {
        let getDocumentForUnlockParams = {
            TableName: process.env.DOCUMENT_TABLE_NAME,
            FilterExpression: 'receiverEmail = :receiverEmail AND letterCode = :letterCode',
            ExpressionAttributeValues: {
                ':receiverEmail': { S: email },
                ':letterCode': { S: letterCode }
            }
        }

        ddb.scan(getDocumentForUnlockParams, function(err, data){
            if (err) {
                console.log("Failed to fetch letter to unlock", err);
                completedCallback("Documents retrieval error");
            } else {
                
                const convertedObjects = data.Items.map((item) => AWS.DynamoDB.Converter.unmarshall(item));
                console.log("Found the following letters with letter code " + letterCode + " and email " + email + " for unlock letter " + JSON.stringify(convertedObjects));
                completedCallback(convertedObjects[0]);
            }
        });
    },

    importLetterImage: function(accountId, letterFileName, file, callback) {
        const base64Data = new Buffer.from(file.replace(/^data:image\/\w+;base64,/, ""), 'base64');
        const type = file.split(';')[0].split('/')[1];
        const s3Params = {
            Bucket: process.env.IMPORT_LETTER_BUCKET_NAME,
            Key: `${accountId}.${new Date().getTime().toString()}.${letterFileName}`,
            Body: base64Data,
            ACL: 'public-read',
            ContentEncoding: 'base64',
            ContentType: `image/${type}`
        }

        s3.upload(s3Params, function (err, data) {
            if (err) {
                console.log('Failed to upload image to S3: ', err);
                callback("Failed");
            } else {
                console.log("Successfully uploading image to S3 for key " + s3Params.Key);
                callback({
                    s3Key: data.key,
                    s3Url: data.Location
                });
            }
        });
    }
}