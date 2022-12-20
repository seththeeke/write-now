module.exports = {
    respond: function(responseData, statusCode){
        return {
            'statusCode': statusCode,
            'body': JSON.stringify({
                'data': responseData
            }),
            'headers': {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "*",
                "Access-Control-Allow-Methods": "*"
            }
        };
    },

    decodeJwt: function(token) {
        return JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    }
}