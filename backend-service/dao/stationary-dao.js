var AWSXRay = require('aws-xray-sdk');
var AWS = AWSXRay.captureAWS(require('aws-sdk'));
AWS.config.update({region: process.env.AWS_REGION});
var ddb = new AWS.DynamoDB({apiVersion: '2012-08-10'});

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
                completedCallback(convertedObjects);
            }
        });
    }
}