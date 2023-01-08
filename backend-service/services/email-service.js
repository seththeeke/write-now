var AWSXRay = require('aws-xray-sdk');
var AWS = AWSXRay.captureAWS(require('aws-sdk'));
AWS.config.update({region: process.env.AWS_REGION});

module.exports = {

    sendShareLetterConfirmation: function(document, callback) {
        console.log("Preparing to send confirmation for letter " + document.id.S);
        // lookup user's account
        // form email and send
        callback(null);
    }
}