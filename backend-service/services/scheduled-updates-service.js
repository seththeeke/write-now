var scheduledUpdatesDao = require('./../dao/scheduled-updates-dao');
var documentsService = require('./documents-service');

module.exports = {

    getScheduledUpdates: function(token, callback) {
        scheduledUpdatesDao.getAllScheduledUpdates(token.accountId, callback);
    },

    addScheduledUpdate: function(token, scheduledUpdate, callback) {
        console.log("Attempting to add a scheduled update: " + JSON.stringify(scheduledUpdate));
        documentsService.getDocumentForAccountId(token.accountId, scheduledUpdate.letterId, function(response){
            if (response && response.response && response.response.id) {
                scheduledUpdatesDao.putScheduledUpdate(token.accountId, scheduledUpdate.letterId, scheduledUpdate.authorization, scheduledUpdate.shareType, scheduledUpdate.receiver, scheduledUpdate.date, function(response) {
                    callback(response);
                });
            } else {
                callback("Failed to find document for account");
            }
        });
    },

    deleteScheduledUpdate: function(token, id, callback) {
        // lookup scheduled update by id
        // verify accountid equals the token id
        // delete the scheduled update
        // invoke callback
    }

}