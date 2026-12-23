const { urlFor } = require("./globalSetup");
process.env.DATABASE_URL = urlFor(`cs_test_${process.env.JEST_WORKER_ID}`);
