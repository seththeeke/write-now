var documentsDao = require('./../dao/documents-dao');
var constants = require('./../util/constants');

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
                completedCallback("Document Not Found");
            }
            completedCallback({
                response
            });
        });
    },

    getLetterById: function(documentId, completedCallback) {
        documentsDao.getDocumentById(documentId, function(response) {
            console.log(response);
            if (response[0].authorization !== constants.AUTH_PUBLIC) {
                // create a metric for trying to access a private letter through public api 
                completedCallback("Document Not Found");
            }
            completedCallback({
                response
            });
        });
    }
}