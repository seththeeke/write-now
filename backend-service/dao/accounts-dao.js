var AWSXRay = require('aws-xray-sdk');
var AWS = AWSXRay.captureAWS(require('aws-sdk'));
AWS.config.update({region: process.env.AWS_REGION});
var ddb = new AWS.DynamoDB({apiVersion: '2012-08-10'});
var uuid = require('uuid');
var metricService = require('./../services/metric-service');

module.exports = {

    getAccountById: function(id, callback) {
        let getAccountParams = {
            TableName: process.env.ACCOUNT_TABLE_NAME,
            KeyConditionExpression: 'id = :id',
            ExpressionAttributeValues: {
                ':id': { S: id }
            }
        }
        ddb.query(getAccountParams, function(err, data){
            if (err) {
                console.log("Failed to find account", err);
                metricService.createMetric(metricService.ACCOUNT_NOT_FOUND, {id});
                callback("Account Not Found");
            } else {
                const convertedObjects = data.Items.map((item) => AWS.DynamoDB.Converter.unmarshall(item));
                callback(convertedObjects[0]);
            }
        }); 
    },

    createUser: function(username, email, membershipType, authenticationReferenceId, completedCallback) {
        let newUserParams = {
            Item: {
                "id": {
                    S: uuid.v4()
                },
                "username": {
                    S: username
                },
                "email": {
                    S: email
                },
                "membershipType": {
                    S: membershipType
                },
                "createdTimestamp": {
                    N: Math.floor(Date.now()).toString()
                },
                "authenticationReferenceId": {
                    S: authenticationReferenceId
                },
                "emailPreferences": {
                    S: "true"
                }
            },
            TableName: process.env.ACCOUNT_TABLE_NAME
        }
    
        ddb.putItem(newUserParams, function(err, data){
            if (err) {
                metricService.createMetric(metricService.ACCOUNT_CREATION_FAILURE, newUserParams.username.S);
                console.log("Failed to add user to account table", err);
            }
            completedCallback('Completed User Creation');
        });
    },

    updateEmailPreference: function(id, emailPreference, callback) {
        let updateEmailParams = {
            ExpressionAttributeNames: {
                "#emailPreferences": "emailPreferences"
            }, 
            ExpressionAttributeValues: {
                ":pref": {
                    S: emailPreference.toString()
                }
            }, 
            Key: {
                "id": {
                    S: id
                }
            }, 
            ReturnValues: "ALL_NEW", 
            TableName: process.env.ACCOUNT_TABLE_NAME, 
            UpdateExpression: "SET #emailPreferences = :pref"
        }

        ddb.updateItem(updateEmailParams, function(err, data){
            if (err) {
                metricService.createMetric(metricService.EMAIL_PREFERENCE_UPDATE_FAILURE, id);
                console.log("Failed to update email preference for user", err);
            }
            callback('Completed email preference updates');
        });
    },

    queryUserByUsername: function(username, completedCallback) {
        let queryUserParams = {
            TableName: process.env.ACCOUNT_TABLE_NAME,
            IndexName: process.env.USERNAME_INDEX_NAME,
            KeyConditionExpression: 'username = :username',
            ExpressionAttributeValues: {
                ':username': { S: username }
            }
        }
        ddb.query(queryUserParams, function(err, data){
            if (err) {
                console.log("Failed to find user", err);
                // log metric for user logged in does not exist exception
                // create new user in user table
                // what do I do when user cannot be found?
                completedCallback({});
            } else {
                completedCallback(data.Items[0]);
            }
        });
    }
}