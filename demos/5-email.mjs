// The mail server is down while Ana books, and the API restarts (a new
// version is installed, or it crashes). Does Ana ever get her confirmation?
import { execSync } from "node:child_process";
import { login, inDays, API } from "./lib.mjs";

const project = process.env.DEMO_PROJECT || "complex-sportiv";
const docker = (action, service) =>
  execSync(`docker ${action} ${project}-${service}-1`, { stdio: "ignore" });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const inbox = async () =>
  (await (await fetch("http://localhost:8025/api/v1/messages")).json())
    .messages;

const ana = await login("ana");
docker("stop -t 1", "mailpit");
console.log("Mail server: down");
const res = await ana("POST", "/reservations", {
  fieldId: 1,
  startsAt: `${inDays(6)}T18:00:00+02:00`,
  minutes: 90,
});
console.log("Ana books:", res.status);
docker("restart -t 1", "api");
console.log("API: restarted");
docker("start", "mailpit");
console.log("Mail server: back");

while (!(await fetch(`${API}/healthz`).catch(() => ({}))).ok) await sleep(300);
const started = Date.now();
let mails = [];
while (!mails.length && Date.now() - started < 20000) {
  await sleep(500);
  mails = await inbox().catch(() => []);
}
console.log(
  mails.length
    ? `SAFE: "${mails[0].Subject}" arrived for ${mails[0].To[0].Address}`
    : "BUG: 20 seconds later, still nothing. The email is lost",
);
