var AWSXRay = require('aws-xray-sdk');
var AWS = AWSXRay.captureAWS(require('aws-sdk'));
AWS.config.update({region: process.env.AWS_REGION});
var ddb = new AWS.DynamoDB({apiVersion: '2012-08-10'});
var uuid = require('uuid');
var metricService = require('./metric-service');

module.exports = {
    createNewUser: function(username, postConfirmationRequest, completedCallback) {
        console.log("Creating new user with username: " + username);
        let newUserParams = {
            Item: {
                "id": {
                    S: uuid.v4()
                },
                "username": {
                    S: username
                },
                "email": {
                    S: postConfirmationRequest.userAttributes.email
                },
                "membershipType": {
                    S: "FREE"
                },
                "createdTimestamp": {
                    N: Math.floor(Date.now()).toString()
                },
                "authenticationReferenceId": {
                    S: postConfirmationRequest.userAttributes.sub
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

    getUserClaimsOverrides: function(username, completedCallback){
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
                completedCallback({
                    "attribute_key2": "attribute_value2",
                    "attribute_key": "attribute_value"
                });
            } else {
                let user = data.Items[0];
                completedCallback({
                    "membershipType": user.membershipType.S,
                    "createdTimestamp": user.createdTimestamp.N
                });
            }
        });
    }
}