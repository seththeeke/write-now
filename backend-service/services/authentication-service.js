var accountsDao = require('./../dao/accounts-dao');

module.exports = {
    createNewUser: function(username, postConfirmationRequest, completedCallback) {
        console.log("Creating new user with username: " + username);
        accountsDao.createUser(username, postConfirmationRequest.userAttributes.email, "FREE", postConfirmationRequest.userAttributes.sub, function(response){
            completedCallback(response);
        });
    },

    getUserClaimsOverrides: function(username, completedCallback){
        accountsDao.queryUserByUsername(username, function(user){
            completedCallback({
                "membershipType": user.membershipType.S,
                "createdTimestamp": user.createdTimestamp.N,
                "accountId": user.id.S,
                "emailPreferences": user.emailPreferences ? user.emailPreferences.S : true
            });
        });
    }
}