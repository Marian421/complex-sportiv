const { urlFor } = require("./globalSetup");
// Redis has numbered databases: one per worker
process.env.REDIS_URL = `${process.env.TEST_REDIS_URL || "redis://localhost:6380"}/${process.env.JEST_WORKER_ID}`;
process.env.REDIS_PREFIX = process.env.JEST_WORKER_ID;
process.env.UPLOADS_DIR = require("path").join(
  require("os").tmpdir(),
  "cs-test-uploads",
);
process.env.DATABASE_URL = urlFor(`cs_test_${process.env.JEST_WORKER_ID}`);
