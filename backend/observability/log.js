const pino = require("pino");
const { trace } = require("@opentelemetry/api");
const context = require("./context");
const config = require("../config");

// One JSON object per line, so Loki can search by field instead of by text.
module.exports = pino({
  level: config.isTest ? "silent" : config.logLevel,
  base: { service: config.serviceName },
  formatters: { level: (level) => ({ level }) },
  timestamp: pino.stdTimeFunctions.isoTime,
  // Added to every line written while handling a request or a job
  mixin: () => ({
    ...context.getStore(),
    traceId: trace.getActiveSpan()?.spanContext().traceId,
  }),
});
