var AWSXRay = require('aws-xray-sdk');
var AWS = AWSXRay.captureAWS(require('aws-sdk'));
AWS.config.update({region: process.env.AWS_REGION});
var ddb = new AWS.DynamoDB({apiVersion: '2012-08-10'});
var metricService = require('./../services/metric-service');

module.exports = {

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

    putScheduledUpdate: function(accountId, letterId, authorization, shareType, receiver, date, callback) {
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
                "date": {
                    S: date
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
    }
}