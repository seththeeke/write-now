var syncResponseUtil = require('./../util/sync-response-util');
var stationaryService = require('./../services/stationary-service');

exports.getStationaryHandler = (event, context, callback) => {
    let decodedToken = syncResponseUtil.decodeJwt(event.headers.Authorization);
    stationaryService.getStationary(decodedToken, function(response) {
        callback(null, syncResponseUtil.respond(response, 200));
    });
};

exports.addStationaryHandler = async (event, context) => {
    console.log("Adding stationary from event " + event);
    let response = await stationaryService.addStationary(event.stationary);
    return response;
}