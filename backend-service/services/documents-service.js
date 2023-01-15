var AWSXRay = require('aws-xray-sdk');
var AWS = AWSXRay.captureAWS(require('aws-sdk'));
AWS.config.update({region: process.env.AWS_REGION});
var sns = new AWS.SNS({apiVersion: '2010-03-31'});
var documentsDao = require('./../dao/documents-dao');
var constants = require('./../util/constants');
var metricService = require('./metric-service');
var emailService = require('./email-service');
var uuid = require('uuid');

module.exports = {

    deleteDocument: function(token, documentId, callback) {
        this._getDocumentForAccountId(token.accountId, documentId, function(response){
            if (response && response.response && response.response.id) {
                documentsDao.deleteDocumentById(
                    token.accountId,
                    documentId,
                    function(response){
                        callback(response);
                    }
                );
            } else {
                metricService.createMetric(metricService.DOCUMENT_NOT_AUTHORIZED_FAILURE, {accountId: token.accountId, documentId: documentId});
                callback("Not Authorized to Delete Document");
            }
        });
    },
    
    saveDocument: function(token, document, completedCallback) {
        console.log("Saving document with id: " + document.id);
        if (document.id) {
            this._getDocumentForAccountId(token.accountId, document.id, function(response){
                if (response && response.response && response.response.id) {
                    documentsDao.putDocument(
                        document.id,
                        token.accountId,
                        token.sub,
                        document.receiverEmail,
                        document.title,
                        document.createdDate,
                        document.body,
                        document.fontFamily,
                        document.stationaryId,
                        document.type,
                        document.sentDate,
                        document.authorization,
                        document.lastModifiedTimestamp,
                        document.shareType,
                        document.letterCode,
                        document.lockStatus,
                        function(response){
                            completedCallback({
                                documentId: response.Item.id.S,
                                lastModifiedTimestamp: response.Item.lastModifiedTimestamp.N
                            });
                        }
                    );
                } else {
                    metricService.createMetric(metricService.DOCUMENT_NOT_AUTHORIZED_FAILURE, {accountId: token.accountId, documentId: document.id});
                    completedCallback("Not Authorized to Save Document");
                }
            });
        } else {
            metricService.createMetric(metricService.NEW_LETTER_CREATED, {accountId: token.accountId});
            documentsDao.putDocument(
                undefined,
                token.accountId,
                token.sub,
                document.receiverEmail,
                document.title,
                document.createdDate,
                document.body,
                document.fontFamily,
                document.stationaryId,
                document.type,
                document.sentDate,
                document.authorization,
                document.lastModifiedTimestamp,
                document.shareType,
                document.letterCode,
                document.lockStatus,
                function(response){
                    completedCallback({
                        documentId: response.Item.id.S,
                        lastModifiedTimestamp: response.Item.lastModifiedTimestamp.N
                    });
                }
            );
        }
    },

    getDocumentsForUser: function(token, completedCallback) {
        documentsDao.getAllDocuments(token.accountId, function(response) {
            completedCallback({
                response
            });
        });
    },

    getDocumentsReceived: function(token, completedCallback) {
        documentsDao.getSentDocuments(token.email, function(response) {
            completedCallback({
                response
            });
        });
    },

    getDocumentById: function(token, documentId, completedCallback) {
        this._getDocumentForAccountIdOrReceiver(token.accountId, token.email, documentId, completedCallback);
    },

    getLetterById: function(documentId, completedCallback) {
        documentsDao.getDocumentById(documentId, function(response) {
            if (response.authorization !== constants.AUTH_PUBLIC) {
                metricService.createMetric(metricService.DOCUMENT_NOT_AUTHORIZED_FAILURE, {
                    targetAccount: response.accountId,
                    documentId
                });
                completedCallback("Document Not Found");
            }
            completedCallback({
                response
            });
        });
    },

    shareDocument: function(accountId, documentId, authorization, shareType, receiverEmail, completedCallback) {
        metricService.createMetric(metricService.SHARE_LETTER, {accountId, documentId, shareType});
        this._getDocumentForAccountId(accountId, documentId, function(response) {
            if (response.response) {
                let document = response.response;
                let letterCode = undefined;
                let lockStatus = undefined;
                if (shareType === "SECRET_KEY") {
                    let randomId = uuid.v4();
                    letterCode = randomId.substring(randomId.length - 5);
                    lockStatus = "LOCKED";
                }
                documentsDao.putDocument(
                    document.id, 
                    document.accountId, 
                    document.authorizationReferenceId, 
                    receiverEmail, 
                    document.title, 
                    document.createdTimestamp, 
                    document.body, 
                    document.fontFamily, 
                    document.stationaryId, 
                    document.type, 
                    new Date().getTime(), 
                    authorization, 
                    document.lastModifiedTimestamp, 
                    shareType,
                    letterCode,
                    lockStatus,
                    function(response) {
                        completedCallback(response);
                    }
                );
            } else {
                metricService.createMetric(metricService.SHARE_LETTER_FAILURE, {accountId, documentId, shareType});
                completedCallback(response);
            }
        });
    },

    unlockLetter: function(token, letterCode, completedCallback) {
        console.log("Attempting to unlock letter for email " + token.email + " and letter code " + letterCode);
        documentsDao.getDocumentForUnlock(token.email, letterCode, function(response){
            console.log(response);
            if (response && response.letterCode === letterCode) {
                let document = response;
                metricService.createMetric(metricService.DOCUMENT_UNLOCK, {email: token.email, documentId: document.id});
                documentsDao.putDocument(
                    document.id, 
                    document.accountId, 
                    document.authorizationReferenceId, 
                    document.receiverEmail, 
                    document.title, 
                    document.createdTimestamp, 
                    document.body, 
                    document.fontFamily, 
                    document.stationaryId, 
                    document.type, 
                    document.sentTimestamp, 
                    document.authorization, 
                    document.lastModifiedTimestamp, 
                    document.shareType,
                    document.letterCode,
                    constants.LETTER_UNLOCKED_STATUS,
                    function(response) {
                        completedCallback(response);
                    }
                );
            } else {
                completedCallback("Document Not Found");
            }
        });
    },

    distributeDocumentEvents: function(event, callback){
        let recordCount = event.Records ? event.Records.length : 0;
        console.log("Distributing " + recordCount + " document events");
        let records = event.Records;
        for (let i in records) {
            let record = records[i];
            var snsParams = {
                Message: JSON.stringify(record),
                MessageDeduplicationId: record.eventId,
                TopicArn: process.env.DOCUMENT_TOPIC_ARN
            };
            sns.publish(snsParams, function(err, data) {
                if (err) {
                    metricService.createMetric(metricService.DISTRIBUTE_EVENT_FAILURE, {eventId: record.eventId});
                    console.log("Failed to distrubute document event", err, JSON.stringify(snsParams));
                }
                console.log(data);
                callback(null, data);
            });
        }
    },

    sendShareLetterConfirmation: function(event, callback) {
        let record = JSON.parse(event.Records[0].body);
        let message = JSON.parse(record.Message);
        let documentToShare = message.dynamodb.NewImage;
        if (this._shouldSendShareConfirmation(message.eventName, documentToShare, message.dynamodb.OldImage)) {
            emailService.sendShareLetterConfirmation(documentToShare, function(response) {
                console.log(response);
                callback(null, response);
            });
        } else {
            console.log("Ignoring event, event is not of interest for share confirmation");
            callback(null, "Ignoring event");
        }
    },

    addNewUserWelcomeLetter: function(email, callback) {
        documentsDao.putDocument(
            undefined,
            "2f65c45b-b221-4ccc-93a0-5cfa8f243f57",
            "cdd7a821-ade6-4dd9-aaac-77fc1f3c45e5",
            email,
            "Welcome to WriteNow!",
            new Date().getTime().toString(),
            "Welcome to WriteNow! \n\n This is the only digital letter business in the world. With WriteNow, you can write and send letters on dozens of stationary using hundreds of fonts for free. You can share them in a variety of ways and can throw away that box of letters you have stashed in your closet. We'll keep all your letters safe and sound. We're so glad you decided to use WriteNow. \n\n Sincerely, \n\n The WriteNow Team",
            "Annie Use Your Telescope",
            "https://stationary-bucket.s3.us-east-1.amazonaws.com/stationary/balloons.PNG",
            "DOCUMENT",
            new Date().getTime().toString(),
            constants.AUTH_PUBLIC,
            new Date().getTime().toString(),
            constants.URL_SHARE_TYPE,
            undefined,
            undefined,
            function(response){
                callback({
                    documentId: response.Item.id.S,
                    lastModifiedTimestamp: response.Item.lastModifiedTimestamp.N
                });
            }
        );
    },

    _shouldSendShareConfirmation: function(eventName, newDocument, oldDocument) {
        return (eventName === "MODIFY" 
            && newDocument.type.S === "DOCUMENT" 
            && parseInt(newDocument.sentTimestamp.N) !== 0
            && parseInt(newDocument.sentTimestamp.N) > parseInt(oldDocument.sentTimestamp.N));
    },

    _getDocumentForAccountId: function(accountId, documentId, completedCallback) {
        documentsDao.getDocumentById(documentId, function(response) {
            if (response.accountId !== accountId) {
                metricService.createMetric(metricService.DOCUMENT_NOT_AUTHORIZED_FAILURE, {
                   sourceAccount: accountId,
                   targetAccount: response.accountId,
                   documentId
                });
                completedCallback("Document Not Found");
            }
            completedCallback({
                response
            });
        });
    },

    _getDocumentForAccountIdOrReceiver: function(accountId, email, documentId, completedCallback) {
        documentsDao.getDocumentById(documentId, function(response) {
            if (response.accountId !== accountId && response.receiverEmail != email) {
                metricService.createMetric(metricService.DOCUMENT_NOT_AUTHORIZED_FAILURE, {
                   sourceAccount: accountId,
                   targetAccount: response.accountId,
                   documentId
                });
                completedCallback("Document Not Found");
            }
            completedCallback({
                response
            });
        });
    }
}