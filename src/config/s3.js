const { S3Client } = require("@aws-sdk/client-s3");
const env = require("./env");

const s3 = new S3Client({
    region: env.AWS_REGION,

    credentials:
        env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY
            ? {
                accessKeyId: env.AWS_ACCESS_KEY_ID,
                secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
            }
            : undefined,
});

module.exports = s3;