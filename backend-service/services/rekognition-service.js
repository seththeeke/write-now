var AWSXRay = require('aws-xray-sdk');
var AWS = AWSXRay.captureAWS(require('aws-sdk'));
AWS.config.update({region: process.env.AWS_REGION});
var rekognition = new AWS.Rekognition({apiVersion: '2016-06-27'});

module.exports = {

    extractTextFromLetter: function(s3Key, callback) {
        var params = {
            Image: {
                S3Object: {
                    Bucket: process.env.IMPORT_LETTER_BUCKET_NAME,
                    Name: s3Key,
                }
            }
        };
        rekognition.detectText(params, function(err, data) {
            if (err) {
                console.log(err, err.stack); // an error occurred
                callback("Failed");
            }
            else {
                let textDetections = data.TextDetections;
                let textBody = "";
                let confidence = 0;
                let count = 0;
                for (let i in textDetections) {
                    let textDetect = textDetections[i];
                    if (textDetect.Type === "LINE") {
                        textBody = textBody + textDetect.DetectedText + "\n";
                        confidence += textDetect.Confidence;
                        count += 1;
                    }
                }
                let totalConfidence = confidence/count;
                console.log("Total confidence of result is " + totalConfidence);
                callback({
                    textBody,
                    totalConfidence
                });
            }
        });
    }
}