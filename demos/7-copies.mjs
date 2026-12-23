// Restart every API copy, one after the other, while people keep using the site.
import { exec, execSync } from "node:child_process";
import { API, login, inDays } from "./lib.mjs";

const project = process.env.DEMO_PROJECT || "complex-sportiv";
const copies = execSync(
  `docker ps --format '{{.Names}}' --filter name=${project}-api-`,
)
  .toString()
  .trim()
  .split("\n");
console.log("API copies:", copies.length);

const answers = {};
const servedBy = new Set();
let running = true;
const visitor = async () => {
  while (running) {
    const res = await fetch(`${API}/fields`).catch(() => ({
      status: "no answer",
    }));
    answers[res.status] = (answers[res.status] || 0) + 1;
    const copy = res.headers?.get("x-served-by");
    if (copy) servedBy.add(copy);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};
const visitors = Array.from({ length: 10 }, visitor);
for (const copy of copies) {
  // 5 seconds to finish, then Docker kills it
  exec(`docker restart -t 5 ${copy}`);
  await new Promise((resolve) => setTimeout(resolve, 9000));
}
running = false;
await Promise.all(visitors);
console.log("Answers during the restarts:", answers);
console.log("Different copies that answered:", servedBy.size);
const failed = Object.entries(answers)
  .filter(([status]) => status !== "200")
  .reduce((sum, [, n]) => sum + n, 0);
console.log(failed ? `BUG: ${failed} failed requests` : "SAFE: nobody noticed");

// 50 bookings for one time, now spread over all copies
const people = [await login("ana"), await login("bogdan")];
const body = {
  fieldId: 2,
  startsAt: `${inDays(8)}T18:00:00+02:00`,
  minutes: 60,
};
const race = await Promise.all(
  Array.from({ length: 50 }, (_, i) =>
    people[i % 2]("POST", "/reservations", body),
  ),
);
console.log(
  "\n50 bookings at once over all copies, winners:",
  race.filter((r) => r.status === 201).length,
);

// Bogdan has the page open while Ana books
const live = await fetch(`${API}/fields/2/events`);
if (!live.headers.get("content-type")?.includes("event-stream")) {
  console.log("BUG: Bogdan's page shows old times until he reloads it");
  process.exit();
}
const reader = live.body.getReader();
await new Promise((resolve) => setTimeout(resolve, 500));
const started = performance.now();
await people[0]("POST", "/reservations", {
  ...body,
  startsAt: `${inDays(8)}T12:00:00+02:00`,
});
while (
  !new TextDecoder().decode((await reader.read()).value).includes("data:")
);
console.log(
  `SAFE: Bogdan's page heard about Ana's booking ${Math.round(performance.now() - started)} ms after her click`,
);
process.exit();
