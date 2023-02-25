var documentsService = require('./../services/documents-service');

exports.handleDocumentEvent = (event, context, callback) => {
    documentsService.distributeDocumentEvents(event, callback);
};

exports.handleShareLetterConfirmation = (event, context, callback) => {
    documentsService.sendShareLetterConfirmation(event, callback);
};

exports.handleNotifyReceiver = (event, context, callback) => {
    documentsService.sendReceiverNotification(event, callback);
};