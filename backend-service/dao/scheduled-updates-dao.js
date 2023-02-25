var AWSXRay = require('aws-xray-sdk');
var AWS = AWSXRay.captureAWS(require('aws-sdk'));
AWS.config.update({region: process.env.AWS_REGION});
var ddb = new AWS.DynamoDB({apiVersion: '2012-08-10'});
var metricService = require('./../services/metric-service');

module.exports = {

    getScheduledUpdateById: function(id, callback) {
        let getScheduledUpdateParams = {
            TableName: process.env.SCHEDULED_UPDATE_TABLE_NAME,
            KeyConditionExpression: 'id = :id',
            ExpressionAttributeValues: {
                ':id': { S: id }
            }
        }
        ddb.query(getScheduledUpdateParams, function(err, data){
            if (err) {
                console.log("Failed to find scheduledUpdate", err);
                metricService.createMetric(metricService.SCHEDULED_UPDATE_NOT_FOUND, {scheduledUpdateId: id});
                callback("Scheduled update not found");
            } else {
                const convertedObjects = data.Items.map((item) => AWS.DynamoDB.Converter.unmarshall(item));
                callback(convertedObjects[0]);
            }
        }); 
    },

    getAllScheduledUpdates: function(accountId, callback) {
        let getScheduledUpdatesParams = {
            TableName: process.env.SCHEDULED_UPDATE_TABLE_NAME,
            IndexName: process.env.SCHEDULED_UPDATE_ACCOUNT_ID_INDEX,
            KeyConditionExpression: 'accountId = :accountId',
            ExpressionAttributeValues: {
                ':accountId': { S: accountId }
            }
        }
        ddb.query(getScheduledUpdatesParams, function(err, data){
            if (err) {
                console.log("Failed to fetch scheduled updates", err);
                callback("Scheduled updates retrieval error");
            } else {
                const convertedObjects = data.Items.map((item) => AWS.DynamoDB.Converter.unmarshall(item));
                // Sort by date field
                callback(convertedObjects);
            }
        });
    },

    getScheduledUpdatesForDate: function(date, callback) {
        let getScheduledUpdatesForDateParams = {
            TableName: process.env.SCHEDULED_UPDATE_TABLE_NAME,
            IndexName: process.env.SCHEDULED_UPDATE_DATE_INDEX_NAME,
            KeyConditionExpression: 'dateField = :dateField',
            ExpressionAttributeValues: {
                ':dateField': { S: date }
            }
        }
        ddb.query(getScheduledUpdatesForDateParams, function(err, data){
            if (err) {
                console.log("Failed to fetch scheduled updates for date: " + date, err);
                callback("Scheduled updates retrieval error");
            } else {
                const convertedObjects = data.Items.map((item) => AWS.DynamoDB.Converter.unmarshall(item));
                callback(convertedObjects);
            }
        });
    },

    putScheduledUpdate: function(accountId, letterId, authorization, shareType, receiver, date, notifyReceiver, callback) {
        let putScheduledUpdateParams = {
            Item: {
                "id": {
                    S: letterId
                },
                "accountId": {
                    S: accountId
                },
                "authorization": {
                    S: authorization ? authorization : "PRIVATE"
                },
                "shareType": {
                    S: shareType
                },
                "receiver": {
                    S: receiver
                },
                "dateField": {
                    S: date
                },
                "notifyReceiver": {
                    S: notifyReceiver.toString()
                }
            },
            TableName: process.env.SCHEDULED_UPDATE_TABLE_NAME
        }
    
        ddb.putItem(putScheduledUpdateParams, function(err, data){
            if (err) {
                metricService.createMetric(metricService.SCHEDULED_UPDATE_CREATION_FAILURE, {accountId, letterId});
                console.log("Failed to create a scheduled update", err);
            }
            callback('Completed Scheduled Update Creation');
        });
    },

    deleteScheduledUpdate: function(id, callback) {
        let deleteParams = {
            Key: {
                "id": {
                    S: id
                }
            },
            TableName: process.env.SCHEDULED_UPDATE_TABLE_NAME
        };
        ddb.deleteItem(deleteParams, function(err, data){
            if (err) {
                metricService.createMetric(metricService.SCHEDULED_UPDATE_DELETE_FAILURE, {accountId, documentId});
                console.log("Failed to delete scheduled update", err, JSON.stringify(deleteParams));
            }
            callback(data);
        });
    }
}