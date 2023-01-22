var AWSXRay = require('aws-xray-sdk');
var AWS = AWSXRay.captureAWS(require('aws-sdk'));
AWS.config.update({region: process.env.AWS_REGION});
var ddb = new AWS.DynamoDB({apiVersion: '2012-08-10'});
var uuid = require('uuid');

module.exports = {

    getStationary: function(completedCallback) {
        let getStationaryParams = {
            TableName: process.env.STATIONARY_TABLE_NAME,
        }

        ddb.scan(getStationaryParams, function(err, data){
            if (err) {
                console.log("Failed to fetch stationary", err);
                completedCallback("Stationary retrieval error");
            } else {
                const convertedObjects = data.Items.map((item) => AWS.DynamoDB.Converter.unmarshall(item));
                convertedObjects.sort(function(a, b){
                    let key1 = a.stationaryKey;
                    let key2 = b.stationaryKey;

                    return (key1 < key2) ? -1 : (key1 > key2) ? 1 : 0;
                });
                completedCallback(convertedObjects);
            }
        });
    },

    putStationary: async function(id, membershipTier, createdTimestamp, stationaryKey) {
        let stationaryPutParams = {
            Item: {
                "id": {
                    S: id ? id : uuid.v4()
                },
                "membershipTier": {
                    S: membershipTier ? membershipTier : "FREE"
                },
                "createdTimestamp": {
                    S: createdTimestamp ? createdTimestamp : new Date().getTime().toString()
                },
                "stationaryKey": {
                    S: stationaryKey
                }
            },
            TableName: process.env.STATIONARY_TABLE_NAME
        }
        let response = await ddb.putItem(stationaryPutParams).promise();
        return response;
    }
}