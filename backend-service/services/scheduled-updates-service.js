var AWSXRay = require('aws-xray-sdk');
var AWS = AWSXRay.captureAWS(require('aws-sdk'));
AWS.config.update({region: process.env.AWS_REGION});
var sqs = new AWS.SQS({apiVersion: '2012-11-05'});
var scheduledUpdatesDao = require('./../dao/scheduled-updates-dao');
var documentsService = require('./documents-service');
var dateUtil = require('./../util/date-util');
var metricService = require('./metric-service');

module.exports = {

    getScheduledUpdates: function(token, callback) {
        scheduledUpdatesDao.getAllScheduledUpdates(token.accountId, callback);
    },

    addScheduledUpdate: function(token, scheduledUpdate, callback) {
        console.log("Attempting to add a scheduled update: " + JSON.stringify(scheduledUpdate));
        documentsService.getDocumentForAccountId(token.accountId, scheduledUpdate.letterId, function(response){
            if (response && response.response && response.response.id) {
                metricService.createMetric(metricService.SCHEDULED_UPDATE_CREATED, scheduledUpdate.letterId);
                scheduledUpdatesDao.putScheduledUpdate(token.accountId, scheduledUpdate.letterId, scheduledUpdate.authorization, scheduledUpdate.shareType, scheduledUpdate.receiver, scheduledUpdate.date, scheduledUpdate.notifyReceiver, function(response) {
                    metricService.createMetric(metricService.SCHEDULED_UPDATE_CREATED, scheduledUpdate.letterId);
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
                        metricService.createMetric(metricService.SCHEDULED_UPDATE_DELETED, response.id);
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
            if (response) {
                console.log("Found results for scheduled updates poller " + JSON.stringify(response));
                let count = 0;
                for (let i in response) {
                    let update = response[i];
                    var sqsParams = {
                        MessageBody: JSON.stringify(update),
                        QueueUrl: process.env.SCHEDULED_UPDATE_QUEUE_URL
                    };
                    sqs.sendMessage(sqsParams, function(err, data) {
                        count++;
                        if (err) {
                            metricService.createMetric(metricService.SCHEDULED_UPDATE_QUEUE_FAILURE, {id: update.id});
                            console.log("Failed to send message with id " + update.id + " to queue for processing");
                            console.log(err);
                        }
                        if (count === response.length) {
                            console.log("Processed all " + count + " messages for scheduled updates");
                            callback("Processed all " + count + " messages for scheduled updates");
                        }
                    });
                }
            } else {
                console.log("There are no messages to process on " + new Date());
                callback("No messages to queue for processing");
            }
        });
    },

    processScheduledUpdateQueue: function(scheduledUpdate, callback) {
        console.log("Processing scheuled update with id: " + scheduledUpdate.id);
        documentsService.shareDocument(scheduledUpdate.accountId, scheduledUpdate.id, scheduledUpdate.authorization, scheduledUpdate.shareType, scheduledUpdate.receiver, function(response) {
            console.log("Successfully processed scheduled update with id: " + scheduledUpdate.id + " removing it from the database");
            metricService.createMetric(metricService.SCHEDULED_UPDATE_PROCESSED, {id: scheduledUpdate.id});
            this.deleteScheduledUpdate({accountId: scheduledUpdate.accountId}, scheduledUpdate.id, callback);
        }.bind(this));
    }

}