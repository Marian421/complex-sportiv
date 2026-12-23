const { AsyncLocalStorage } = require("async_hooks");

// Remembers which request (or job) the running code belongs to, without
// passing it through every function. Each request sees only its own value.
module.exports = new AsyncLocalStorage();
