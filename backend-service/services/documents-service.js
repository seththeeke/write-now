var documentsDao = require('./../dao/documents-dao');
var constants = require('./../util/constants');
var metricService = require('./metric-service');
var uuid = require('uuid');

module.exports = {

    deleteDocument: function(token, documentId, completedCallback) {
        this._getDocumentForAccountId(token.accountId, documentId, function(response){
            if (response && response.response && response.response.id) {
                documentsDao.deleteDocumentById(
                    token.accountId,
                    documentId,
                    function(response){
                        completedCallback(response);
                    }
                );
            } else {
                metricService.createMetric(metricService.DOCUMENT_NOT_AUTHORIZED_FAILURE, {accountId: token.accountId, documentId: documentId});
                completedCallback("Not Authorized to Delete Document");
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
                        document.receiverAccountId,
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
                document.id,
                token.accountId,
                token.sub,
                document.receiverAccountId,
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
        documentsDao.getDocumentForUnlock(token.email, letterCode, function(response){
            console.log(response);
            if (response.letterCode === letterCode) {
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