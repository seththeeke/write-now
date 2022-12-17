var authentication = require('./../services/authentication-service');

exports.postAuthenticationHandler = async (event) => {
    console.log("Handling authentication of user");
    console.log(event);
    return "";
}