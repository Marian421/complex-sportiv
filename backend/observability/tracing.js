// Must be loaded before express, pg and ioredis: it wraps them, so every
// request, query and Redis command is timed. Off unless an address is set.
if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
  const { NodeSDK } = require("@opentelemetry/sdk-node");
  const {
    OTLPTraceExporter,
  } = require("@opentelemetry/exporter-trace-otlp-http");
  const {
    HttpInstrumentation,
  } = require("@opentelemetry/instrumentation-http");
  const {
    ExpressInstrumentation,
  } = require("@opentelemetry/instrumentation-express");
  const { PgInstrumentation } = require("@opentelemetry/instrumentation-pg");
  const {
    IORedisInstrumentation,
  } = require("@opentelemetry/instrumentation-ioredis");

  process.env.OTEL_SERVICE_NAME ||= "api";
  const quiet = /^\/(healthz|readyz)/;
  new NodeSDK({
    traceExporter: new OTLPTraceExporter(),
    instrumentations: [
      new HttpInstrumentation({
        ignoreIncomingRequestHook: (req) => quiet.test(req.url),
      }),
      new ExpressInstrumentation({ ignoreLayersType: ["middleware"] }),
      // Only as part of a request or job, not the worker's constant polling
      new PgInstrumentation({ requireParentSpan: true }),
      new IORedisInstrumentation({ requireParentSpan: true }),
    ],
  }).start();
}
