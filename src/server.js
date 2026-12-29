const app = require("./app");
const env = require("./config/env");
const { connectDB } = require("./config/db");

const startServer = async () => {
  try {
    await connectDB();
  } catch (error) {
    console.error("Starting API in degraded mode:", error.message);
  }

  app.listen(env.PORT, () => {
    console.log(`Server running on port ${env.PORT}`);
  });
};

startServer();