var documentsDao = require('./../dao/documents-dao');
var constants = require('./../util/constants');
var metricService = require('./metric-service');

module.exports = {
    
    deleteDocument: function(token, documentId, completedCallback) {
        // need to load document and check if accountId on the token matches the accountId on the existing document
        documentsDao.deleteDocumentById(
            token.accountId,
            documentId,
            function(response){
                completedCallback(response);
            }
        );
    },
    
    saveDocument: function(token, document, completedCallback) {
        console.log("Saving document with id: " + document.id);
        if (document.id) {
            // load existing document
            // check if accountId on document.accountId.S === token.accountId
            // reject if they are different
            // move forward if not
        }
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
            function(response){
                completedCallback({
                    documentId: response.Item.id.S,
                    lastModifiedTimestamp: response.Item.lastModifiedTimestamp.N
                });
            }
        );
    },

    getDocumentsForUser: function(token, completedCallback) {
        documentsDao.getAllDocuments(token.accountId, function(response) {
            completedCallback({
                response
            });
        });
    },

    getDocumentById: function(token, documentId, completedCallback) {
        documentsDao.getDocumentById(documentId, function(response) {
            if (response[0].accountId !== token.accountId) {
                metricService.createMetric(metricService.DOCUMENT_NOT_AUTHORIZED_FAILURE, {
                   sourceAccount: token.accountId,
                   targetAccount: response[0].accountId,
                   documentId
                });
                completedCallback("Document Not Found");
            }
            completedCallback({
                response
            });
        });
    },

    getLetterById: function(documentId, completedCallback) {
        documentsDao.getDocumentById(documentId, function(response) {
            if (response[0].authorization !== constants.AUTH_PUBLIC) {
                metricService.createMetric(metricService.DOCUMENT_NOT_AUTHORIZED_FAILURE, {
                    targetAccount: response[0].accountId,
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