require("dotenv").config();

const { validateApiTestEnvironment } = require("../config/apiTest");

try {
  validateApiTestEnvironment();
} catch (error) {
  console.error(`API test startup refused: ${error.message}`);
  process.exitCode = 1;
}

if (!process.exitCode) {
  require("../server");
}
