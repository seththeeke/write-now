var metricService = require('./../services/metric-service');
var syncResponseUtil = require('./../util/sync-response-util');
var documentsService = require('./../services/documents-service');

exports.getDocumentsHandler = (event, context, callback) => {
    let decodedToken = syncResponseUtil.decodeJwt(event.headers.Authorization);
    if (event.queryStringParameters && event.queryStringParameters.documentId){
        documentsService.getDocumentById(decodedToken, event.queryStringParameters.documentId, function(response) {
            callback(null, syncResponseUtil.respond(response, 200));
        });
    } else if  (event.queryStringParameters && event.queryStringParameters.email){
        documentsService.getDocumentsReceived(decodedToken, function(response) {
            callback(null, syncResponseUtil.respond(response, 200));
        });
    } else {
        documentsService.getDocumentsForUser(decodedToken, function(response) {
            callback(null, syncResponseUtil.respond(response, 200));
        });
    }
};

exports.saveDocumentHandler = (event, context, callback) => {
    let decodedToken = syncResponseUtil.decodeJwt(event.headers.Authorization);
    let document = JSON.parse(event.body);
    documentsService.saveDocument(decodedToken, document, function(response) {
        callback(null, syncResponseUtil.respond(response, 200));
    });
};

exports.deleteDocumentHandler = (event, context, callback) => {
    let decodedToken = syncResponseUtil.decodeJwt(event.headers.Authorization);
    if (event.queryStringParameters && event.queryStringParameters.documentId){
        documentsService.deleteDocument(decodedToken, event.queryStringParameters.documentId, function(response) {
            callback(null, syncResponseUtil.respond(response, 200));
        });
    } else {
        callback(null, syncResponseUtil.respond("No document id provided", 500));
    }
};

exports.shareLetterHandler = (event, context, callback) => {
    let decodedToken = syncResponseUtil.decodeJwt(event.headers.Authorization);
    let document = JSON.parse(event.body);
    if (document) {
        documentsService.shareDocument(decodedToken.accountId, document.documentId, document.authorization, document.shareType, document.receiverEmail, function(response){
            callback(null, syncResponseUtil.respond(response, 200));
        });
    } else {
        callback(null, syncResponseUtil.respond("document information is required to share", 500));
    }
}

exports.unlockLetterHandler = (event, context, callback) => {
    let decodedToken = syncResponseUtil.decodeJwt(event.headers.Authorization);
    if (event.queryStringParameters && event.queryStringParameters.letterCode){
        documentsService.unlockLetter(decodedToken, event.queryStringParameters.letterCode, function(response) {
            callback(null, syncResponseUtil.respond(response, 200));
        });
    } else {
        callback(null, syncResponseUtil.respond("Letter code is required", 500));
    }
};

exports.importLetterHandler = (event, context, callback) => {
    let decodedToken = syncResponseUtil.decodeJwt(event.headers.Authorization);
    let file = JSON.parse(event.body);
    if (event.queryStringParameters && event.queryStringParameters.letterTitle && file){
        documentsService.importLetter(decodedToken, event.queryStringParameters.letterTitle, event.queryStringParameters.letterFrom, event.queryStringParameters.letterFileTitle, file.letterBase64, function(response) {
            callback(null, syncResponseUtil.respond(response, 200));
        });
    } else {
        callback(null, syncResponseUtil.respond("Letter title and file are required", 500));
    }
};