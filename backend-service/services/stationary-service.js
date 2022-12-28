var stationaryDao = require('./../dao/stationary-dao');

module.exports = {

    getStationary: function(token, completedCallback) {
        stationaryDao.getStationary(completedCallback);
    }
}