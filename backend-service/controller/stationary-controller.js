var syncResponseUtil = require('./../util/sync-response-util');
var stationaryService = require('./../services/stationary-service');

exports.getStationaryHandler = (event, context, callback) => {
    let decodedToken = syncResponseUtil.decodeJwt(event.headers.Authorization);
    stationaryService.getStationary(decodedToken, function(response) {
        callback(null, syncResponseUtil.respond(response, 200));
    });
};