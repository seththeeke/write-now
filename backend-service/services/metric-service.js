module.exports = {

    USER_LOGIN_METRIC: "USER_LOGIN",
    FORGOT_PASSWORD: "FORGOT_PASSWORD",
    NEW_USER_SIGNUP: "NEW_USER_SIGNUP",
    ACCOUNT_CREATION_FAILURE: "ACCOUNT_CREATION_FAILURE",
    DOCUMENT_SAVE_FAILURE: "DOCUMENT_SAVE_FAILURE",
    DOCUMENT_DELETE_FAILURE: "DOCUMENT_DELETE_FAILURE",
    DOCUMENT_NOT_FOUND_FAILURE: "DOCUMENT_NOT_FOUND",
    DOCUMENT_NOT_AUTHORIZED_FAILURE: "DOCUMENT_NOT_AUTHORIZED_FAILURE",
    SHARE_LETTER: "SHARE_LETTER",
    SHARE_LETTER_FAILURE: "SHARE_LETTER_FAILURE",
    NEW_LETTER_CREATED: "NEW_LETTER_CREATED",

    createMetric: function(metricCode, metricBody){
        if (metricBody) {
            console.log("Metric:" + metricCode + ":" + JSON.stringify(metricBody));
        } else {
            console.log("Metric:" + metricCode);
        }
    }
}