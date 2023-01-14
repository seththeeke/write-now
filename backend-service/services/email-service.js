var AWSXRay = require('aws-xray-sdk');
var AWS = AWSXRay.captureAWS(require('aws-sdk'));
AWS.config.update({region: process.env.AWS_REGION});
var constants = require('./../util/constants');
var metricService = require('./metric-service');

var ses = new AWS.SES({apiVersion: '2010-12-01'});

var BASE_URL = "https://writenow.social/letters/";

module.exports = {

    sendShareLetterConfirmation: function(document, callback) {
        console.log("Preparing to send confirmation for letter " + document.id.S);
        // lookup user's account
        // check user email preferences
        let sendEmailParams = undefined;
        if (document.authorization.S === constants.AUTH_PRIVATE) {
            if (document.shareType.S === constants.URL_SHARE_TYPE) {
                sendEmailParams = this._getPrivateUrlConfiguration(document);
            }
            if (document.shareType.S === constants.QR_CODE) {
                sendEmailParams = this._getPrivateQrCodeConfiguration(document);
            }
            if (document.shareType.S === constants.SECRET_KEY) {
                sendEmailParams = this._getSecretKeyConfiguration(document);
            }
        }
        
        if (sendEmailParams) {
            ses.sendTemplatedEmail(sendEmailParams, function(err, data) {
                if (err) {
                    console.log("Failed to send email confirmation");
                    metricService.createMetric(metricService.EMAIL_SEND_FAILURE, {documentId: document.id.S});
                    callback(err);
                } else {
                    console.log("Successfully sent email to email address " + sendEmailParams.Destination.ToAddresses);
                    callback(data);
                }
            });
        } else {
            console.log("Unsupported share type for email confirmation");
            callback(null);
        }
    },

    sendNewUserSignupConfirmation: function(callback) {
        console.log("Preparing to send confirmation for new user signup");
        // lookup user's account
        // form email and send
        callback(null);
    },

    _getPrivateUrlConfiguration: function(document) {
        return {
            Destination: {
              ToAddresses: [
                "seththeeke@gmail.com",
              ]
            },
            Template: 'ShareLetterViaUrlConfirmation',
            TemplateData: JSON.stringify(
                {
                    "letterName": document.title.S,
                    "letterUrl": BASE_URL + document.id.S,
                    "receiverEmailAddress": document.receiverEmail.S
                }
            ),
            Source: 'support@writenow.social',
        }
    },

    _getPrivateQrCodeConfiguration: function(document) {
        return {
            Destination: {
              ToAddresses: [
                "seththeeke@gmail.com",
              ]
            },
            Template: 'ShareLetterViaUrlConfirmation',
            TemplateData: JSON.stringify(
                {
                    "letterName": document.title.S,
                    "letterUrl": BASE_URL + document.id.S,
                    "receiverEmailAddress": document.receiverEmail.S
                }
            ),
            Source: 'support@writenow.social',
        }
    },

    _getSecretKeyConfiguration: function(document) {
        return {
            Destination: {
              ToAddresses: [
                "seththeeke@gmail.com",
              ]
            },
            Template: 'ShareLetterViaSecretCodeConfirmation',
            TemplateData: JSON.stringify(
                {
                    "letterName": document.title.S,
                    "letterUrl": BASE_URL + document.id.S,
                    "receiverEmailAddress": document.receiverEmail.S,
                    "letterCode": document.letterCode.S
                }
            ),
            Source: 'support@writenow.social',
        }
    }
}