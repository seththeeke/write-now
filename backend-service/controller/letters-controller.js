var metricService = require('./../services/metric-service');
var syncResponseUtil = require('./../util/sync-response-util');
var documentsService = require('./../services/documents-service');

exports.getLetterHandler = (event, context, callback) => {
    if (event.queryStringParameters && event.queryStringParameters.letterId){
        documentsService.getLetterById(event.queryStringParameters.letterId, function(response) {
            callback(null, syncResponseUtil.respond(response, 200));
        });
    } else {
        callback(null, syncResponseUtil.respond("Letter ID is a required parameter", 500));
    }
};