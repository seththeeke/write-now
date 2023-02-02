var syncResponseUtil = require('./../util/sync-response-util');
var scheduledUpdatesService = require('./../services/scheduled-updates-service');

exports.getScheduledUpdateHandler = (event, context, callback) => {
    let decodedToken = syncResponseUtil.decodeJwt(event.headers.Authorization);
    scheduledUpdatesService.getScheduledUpdates(decodedToken, function(response) {
        callback(null, syncResponseUtil.respond(response, 200))
    });
};

exports.addScheduledUpdateHandler = (event, context, callback) => {
    let decodedToken = syncResponseUtil.decodeJwt(event.headers.Authorization);
    let scheduledUpdate = JSON.parse(event.body);
    scheduledUpdatesService.addScheduledUpdate(decodedToken, scheduledUpdate, function(response) {
        callback(null, syncResponseUtil.respond(response, 200));
    });
};

exports.deleteScheduledUpdateHandler = (event, context, callback) => {
    let decodedToken = syncResponseUtil.decodeJwt(event.headers.Authorization);
    console.log(event);
    if (event.queryStringParameters && event.queryStringParameters.documentId){
        scheduledUpdatesService.deleteScheduledUpdate(decodedToken, event.queryStringParameters.documentId, function(response) {
            callback(null, syncResponseUtil.respond(response, 200));
        });
    } else {
        callback(null, syncResponseUtil.respond("No document id provided", 500));
    }
};

exports.pollScheduledUpdatesHandler = (event, context, callback) => {
    scheduledUpdatesService.processScheduledUpdates(function(response) {
        callback(null, response);
    });
};

exports.scheduledUpdatesQueueProcessingHandler = (event, context, callback) => {
    console.log(event);
    if (event && event.Records) {
        scheduledUpdatesService.processScheduledUpdateQueue(JSON.parse(event.Records[0].body), function(response) {
            callback(null, response);
        });
    } else {
        console.log("No records in event to process");
        callback("No records to process");
    }
}