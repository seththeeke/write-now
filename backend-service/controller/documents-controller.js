var metricService = require('./../services/metric-service');
var syncResponseUtil = require('./../util/sync-response-util');

exports.getDocumentsHandler = (event, context, callback) => {
    console.log(event);
    return callback(null, syncResponseUtil.respond(event, 200));
};