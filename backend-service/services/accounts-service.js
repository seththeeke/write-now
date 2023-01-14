var AWSXRay = require('aws-xray-sdk');
var AWS = AWSXRay.captureAWS(require('aws-sdk'));
AWS.config.update({region: process.env.AWS_REGION});
var accountsDao = require('./../dao/accounts-dao');
var metricService = require('./metric-service');

module.exports = {

    getAccount: function(accountId, callback) {
        accountsDao.getAccountById(accountId, callback);
    },

    updateEmailPreferencesForAccount: function(accountId, emailPreference, callback) {
        console.log("Setting email preference for account " + accountId + " to " + emailPreference);
        // accounting for any strange values. Defaulting to false
        if (!emailPreference) {
            emailPreference = false;
        }
        accountsDao.updateEmailPreference(
            accountId,
            emailPreference,
            function(response){
                callback({
                    emailPreference: emailPreference
                });
            }
        );
    }
}