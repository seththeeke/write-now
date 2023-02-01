var scheduledUpdatesDao = require('./../dao/scheduled-updates-dao');
var documentsService = require('./documents-service');
var dateUtil = require('./../util/date-util');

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
        console.log("Attempting to delete scheduled update with id: " + id);
        scheduledUpdatesDao.getScheduledUpdateById(id, function(response) {
            if (response && response.id) {
                let update = response;
                // verify accountid equals the token id
                if (update.accountId === token.accountId) {
                    scheduledUpdatesDao.deleteScheduledUpdate(id, function(response) {
                        callback(response);
                    });
                } else {
                    callback("User is not authorized to delete scheduled update");
                }
            } else {
                callback("No scheduled update found for id: " + id);
            }
        })
    },

    processScheduledUpdates: function(callback) {
        console.log("Processing scheduled updates for: " + new Date());
        scheduledUpdatesDao.getScheduledUpdatesForDate(dateUtil.getFormattedDate(new Date()), function(response) {
            console.log(response);
        });
    }

}