// How many page views per second can the system answer?
//   docker run --rm --network complex-sportiv_default -v ./load:/load:ro grafana/k6 run /load/browse.js
// The load grows whether or not answers come back, like real visitors do.
import http from "k6/http";
import { check } from "k6";

const API = __ENV.API || "http://web:8080/api";

export const options = {
  scenarios: {
    browse: {
      executor: "ramping-arrival-rate",
      startRate: 200,
      timeUnit: "1s",
      preAllocatedVUs: 300,
      maxVUs: 600,
      stages: [
        { target: 200, duration: "5s" },
        { target: Number(__ENV.PEAK || 3000), duration: "20s" },
      ],
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<200"],
  },
  summaryTrendStats: ["med", "p(95)", "p(99)", "max"],
};

const day = (n) =>
  new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

export default function () {
  const field = 1 + Math.floor(Math.random() * 2);
  const date = day(1 + Math.floor(Math.random() * 14));
  const res = http.get(
    `${API}/fields/${field}/availability?date=${date}&minutes=90`,
    {
      tags: { name: "availability" },
    },
  );
  check(res, { 200: (r) => r.status === 200 });
}
