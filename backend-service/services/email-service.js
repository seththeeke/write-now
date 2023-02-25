var AWSXRay = require('aws-xray-sdk');
var AWS = AWSXRay.captureAWS(require('aws-sdk'));
AWS.config.update({region: process.env.AWS_REGION});
var constants = require('./../util/constants');
var metricService = require('./metric-service');
var accountsDao = require('./../dao/accounts-dao');
var QRCode = require('qrcode');
var s3 = new AWS.S3({apiVersion: '2006-03-01'});
var ses = new AWS.SES({apiVersion: '2010-12-01'});

var BASE_URL = "https://writenow.social";
var PRIVATE_PATH = "/letters/";
var PUBLIC_PATH = "/view/";

module.exports = {

    sendShareLetterConfirmation: function(document, callback) {
        console.log("Preparing to send confirmation for letter " + document.id.S);
        accountsDao.getAccountById(document.accountId.S, function(response){
            // only send emails if their email preference is set to true or does not exist
            if (response.emailPreferences !== "false") {
                if (document.shareType.S === constants.QR_CODE) {
                    this._sendQrCodeEmail(document, response.email, function(response){
                        console.log("Successfully sent QR Code email");
                        callback(response);
                    });
                } else {
                    let sendEmailParams = undefined;
                    if (document.shareType.S === constants.URL_SHARE_TYPE) {
                            sendEmailParams = this._getUrlConfiguration(document, response.email);
                    } else if (document.shareType.S === constants.SECRET_KEY) {
                        sendEmailParams = this._getSecretKeyConfiguration(document, response.email);
                    } else {
                        console.log("Unsupported share type for confirmation email: " + document.shareType.S);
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
                }
            }
            else {
                console.log("User " + document.accountId.S + " has email preferences set to false");
                callback(null);
            }
        }.bind(this));
    },

    sendReceiverNotification: function(document, callback) {
        accountsDao.getAccountById(document.accountId.S, function(response){
            let letterUrl = this._getShareUrl(document);
            let sendEmailParams = {
                Destination: {
                  ToAddresses: [
                    document.receiverEmail.S,
                  ]
                },
                Template: 'ReceiverShareLetterNotification',
                TemplateData: JSON.stringify(
                    {
                        "letterName": document.title.S,
                        "letterUrl": letterUrl,
                        "fromAddress": response.email
                    }
                ),
                Source: 'support@writenow.social',
            }
            ses.sendTemplatedEmail(sendEmailParams, function(err, data) {
                if (err) {
                    console.log("Failed to send receiver notification");
                    metricService.createMetric(metricService.EMAIL_SEND_FAILURE, {documentId: document.id.S});
                    callback(err);
                } else {
                    console.log("Successfully sent email to email address " + sendEmailParams.Destination.ToAddresses);
                    callback(data);
                }
            });
        }.bind(this));
    },

    sendNewUserSignupConfirmation: function(callback) {
        console.log("Preparing to send confirmation for new user signup");
        // lookup user's account
        // form email and send
        callback(null);
    },

    _getUrlConfiguration: function(document, toEmail) {
        let letterUrl = this._getShareUrl(document);
        return {
            Destination: {
              ToAddresses: [
                toEmail,
              ]
            },
            Template: 'ShareLetterViaUrlConfirmation',
            TemplateData: JSON.stringify(
                {
                    "letterName": document.title.S,
                    "letterUrl": letterUrl,
                    "receiverEmailAddress": document.receiverEmail.S
                }
            ),
            Source: 'support@writenow.social',
        }
    },

    _sendQrCodeEmail: function(document, toEmail, callback) {
        let letterUrl = this._getShareUrl(document);
        QRCode.toDataURL(letterUrl, function (err, base64) {
            const base64Data = new Buffer.from(base64.replace(/^data:image\/\w+;base64,/, ""), 'base64');
            const type = base64.split(';')[0].split('/')[1];
            const image_name = Date.now() + "-" + Math.floor(Math.random() * 1000);
            const params = {
                Bucket: process.env.QR_CODE_BUCKET_NAME,
                Key: `${image_name}.${type}`,
                Body: base64Data,
                ACL: 'public-read',
                ContentEncoding: 'base64',
                ContentType: `image/${type}`
            }
            s3.upload(params, function (err, data) {
                if (err) {
                    console.log('ERROR MSG: ', err);
                } else {
                    let emailParams = {
                        Destination: {
                            ToAddresses: [
                                toEmail,
                            ]
                        },
                        Template: 'SharePrivateLetterViaQrCodeConfirmation',
                        TemplateData: JSON.stringify(
                            {
                                "letterName": document.title.S,
                                "letterUrl": letterUrl,
                                "receiverEmailAddress": document.receiverEmail.S,
                                "qrCodeImageUrl": data.Location
                            }
                        ),
                        Source: 'support@writenow.social',
                    }
                    ses.sendTemplatedEmail(emailParams, function(err, data) {
                        if (err) {
                            console.log("Failed to send qr code email confirmation");
                            metricService.createMetric(metricService.EMAIL_SEND_FAILURE, {documentId: document.id.S});
                            callback(err);
                        } else {
                            console.log("Successfully sent qr code email to email address " + emailParams.Destination.ToAddresses);
                            callback(data);
                        }
                    });
                    console.log('Successfully uploaded data');
                }
            });
        });
    },

    _getSecretKeyConfiguration: function(document, toEmail) {
        let letterUrl = this._getShareUrl(document);
        return {
            Destination: {
              ToAddresses: [
                toEmail,
              ]
            },
            Template: 'ShareLetterViaSecretCodeConfirmation',
            TemplateData: JSON.stringify(
                {
                    "letterName": document.title.S,
                    "letterUrl": letterUrl,
                    "receiverEmailAddress": document.receiverEmail.S,
                    "letterCode": document.letterCode.S
                }
            ),
            Source: 'support@writenow.social',
        }
    },

    _getShareUrl: function(document) {
        let url = BASE_URL + PRIVATE_PATH + document.id.S;
        if (document.authorization.S === "PUBLIC") {
            url = BASE_URL + PUBLIC_PATH + document.id.S;
        }
        return url;
    }
}