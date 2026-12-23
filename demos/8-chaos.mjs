// Break the parts one by one while people browse, book and pay.
import { execSync } from "node:child_process";
import { API, client, login, inDays } from "./lib.mjs";

const project = process.env.DEMO_PROJECT || "complex-sportiv";
const docker = (action, name) =>
  execSync(`docker ${action} ${project}-${name}-1`.replace(/-(\d)-1$/, "-$1"), {
    stdio: "ignore",
  });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const visitor = client();
let views;
let bookings;
let running = true;
const count = (into, status) => (into[status] = (into[status] || 0) + 1);
const browse = async () => {
  while (running) {
    const { status } = await visitor(
      "GET",
      `/fields/1/availability?date=${inDays(3)}&minutes=60`,
    ).catch(() => ({ status: "none" }));
    count(views, status);
    await sleep(20);
  }
};

const ana = await login("ana");
const inbox = "http://localhost:8025/api/v1/messages?limit=1";
const totals = async () => ({
  confirmed: (await ana("GET", "/reservations")).data.filter(
    (r) => r.payment_status === "paid",
  ).length,
  emails: (await (await fetch(inbox)).json()).total,
});
const start = await totals();

// Ana books, pays, and does it again: a new time every round
let paid = 0;
const buy = async () => {
  for (let n = 0; running; n++) {
    const startsAt = new Date(`${inDays(10 + Math.floor(n / 12))}T08:00:00Z`);
    startsAt.setUTCHours(8 + (n % 12));
    const res = await ana("POST", "/reservations", {
      fieldId: 1,
      startsAt: startsAt.toISOString(),
      minutes: 60,
    }).catch(() => ({ status: "none" }));
    count(bookings, res.status);
    if (res.status === 201) {
      const pay = await ana("POST", `/reservations/${res.data.id}/pay`).catch(
        () => ({}),
      );
      if (pay.status === 200) {
        await fetch(pay.data.url, {
          method: "POST",
          body: new URLSearchParams({ outcome: "paid" }),
          redirect: "manual",
        });
        paid++;
      } else
        await ana("DELETE", `/reservations/${res.data.id}`).catch(() => {});
    }
    await sleep(250);
  }
};

const step = async (label, action, ms = 5000) => {
  views = {};
  bookings = {};
  action();
  await sleep(ms);
  console.log(label.padEnd(34), "views", views, "bookings", bookings);
};
views = {};
bookings = {};
const everyone = [browse(), browse(), browse(), browse(), browse(), buy()];

await step("everything works", () => {});
await step("Redis stopped", () => docker("stop -t 1", "redis"));
await step("Redis back", () => docker("start", "redis"));
await step("one API copy killed", () => docker("kill", "api-2"));
await step("that copy back", () => docker("start", "api-2"));
await step("worker stopped", () => docker("kill", "worker"));
await step("worker back", () => docker("start", "worker"));
await step("Postgres stopped", () => docker("stop -t 2", "postgres"));
await step("Postgres back", () => docker("start", "postgres"));
running = false;
await Promise.all(everyone);

// Did every paid booking get confirmed and mailed in the end?
const before = Date.now();
let state;
do {
  await sleep(1000);
  const now = await totals();
  state = {
    paid,
    confirmed: now.confirmed - start.confirmed,
    emails: now.emails - start.emails,
  };
} while (
  (state.confirmed < paid || state.emails < paid) &&
  Date.now() - before < 90000
);
console.log(`\nAfter ${Math.round((Date.now() - before) / 1000)} s:`, state);
console.log(
  state.confirmed === paid && state.emails >= paid
    ? "SAFE: every payment became a booking with an email"
    : "BUG: something got lost",
);
