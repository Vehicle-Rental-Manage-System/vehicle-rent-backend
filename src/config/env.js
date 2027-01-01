const dotenv = require("dotenv");

dotenv.config();

const env = {
    PORT: Number(process.env.PORT) || 5000,

    NODE_ENV: process.env.NODE_ENV || "development",

    DB_HOST: process.env.DB_HOST || "localhost",

    DB_PORT: Number(process.env.DB_PORT) || 3306,

    DB_USER: process.env.DB_USER,

    DB_PASSWORD: process.env.DB_PASSWORD,

    DB_NAME: process.env.DB_NAME || "vehicle_rental_db",

    DB_ALLOW_PUBLIC_KEY_RETRIEVAL:
        process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true",

    JWT_SECRET: process.env.JWT_SECRET,

    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "1d",

    FRONTEND_URL: process.env.FRONTEND_URL || "http://localhost:3000",

    AWS_REGION: process.env.AWS_REGION,

    AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,

    AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,

    AWS_BUCKET_NAME: process.env.AWS_BUCKET_NAME,
};

if (!env.DB_USER) {
    throw new Error("DB_USER is required");
}

if (!env.JWT_SECRET) {
    throw new Error("JWT_SECRET is required");
}

module.exports = env;