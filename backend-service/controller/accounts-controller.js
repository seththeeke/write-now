var metricService = require('./../services/metric-service');
var syncResponseUtil = require('./../util/sync-response-util');
var accountsService = require('./../services/accounts-service');

exports.getAccountHandler = (event, context, callback) => {
    let decodedToken = syncResponseUtil.decodeJwt(event.headers.Authorization);
    accountsService.getAccount(decodedToken.accountId, function(response){
        callback(null, syncResponseUtil.respond(response, 200));
    });
}

exports.updateEmailPreferencesHandler = (event, context, callback) => {
    let decodedToken = syncResponseUtil.decodeJwt(event.headers.Authorization);
    let emailPreferences = JSON.parse(event.body);
    if (emailPreferences !== undefined) {
        metricService.createMetric(metricService.EMAIL_PREFERENCE_UPDATE, emailPreferences);
        accountsService.updateEmailPreferencesForAccount(decodedToken.accountId, emailPreferences, function(response){
            callback(null, syncResponseUtil.respond(response, 200));
        });
    } else {
        callback(null, syncResponseUtil.respond("email preference is a required parameter", 500));
    }
}