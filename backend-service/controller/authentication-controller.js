var authenticationService = require('./../services/authentication-service');
var metricService = require('./../services/metric-service');

exports.postConfirmationHandler = (event, context, callback) => {
    console.log(event);
    if (event.triggerSource === "PostConfirmation_ConfirmForgotPassword") {
        metricService.createMetric(metricService.FORGOT_PASSWORD, event.userName);
        // send email stating their password has been reset
        callback(null, event);
    } else if (event.triggerSource === "PostConfirmation_ConfirmSignUp") {
        metricService.createMetric(metricService.NEW_USER_SIGNUP, event.userName);
        authenticationService.createNewUser(event.userName, event.request, function(status) {
            callback(null, event);
        });
        // send new user welcome email
    } else {
        console.log("Post confirmation does nothing for trigger source: " + event.triggerSource);
        callback(null, event);
    }
};

exports.postAuthenticationHandler = (event, context, callback) => {
    metricService.createMetric(metricService.USER_LOGIN_METRIC, event.userName);
    // update user lastLoginTime
    callback(null, event);
};

exports.preTokenGenerationHandler = (event, context, callback) => {
    console.log(event);
    authenticationService.getUserClaimsOverrides(event.userName, function(overrides) {
        event.response = {
            "claimsOverrideDetails": {
                "claimsToAddOrOverride": overrides
            }
        };
        callback(null, event);
    });
};