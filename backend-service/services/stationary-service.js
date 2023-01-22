var stationaryDao = require('./../dao/stationary-dao');

module.exports = {

    getStationary: function(token, callback) {
        stationaryDao.getStationary(callback);
    },

    addStationary: async function(stationaries) {
        let responses = [];
        for (let i in stationaries) {
            let stationary = stationaries[i];
            let putResponse = await stationaryDao.putStationary(stationary.id, stationary.membershipTier, stationary.createdTimestamp, stationary.key);
            responses.push(putResponse);
        }
        return responses;
    }
}