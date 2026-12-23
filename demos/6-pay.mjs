// What happens when someone books and never pays?
// demos/run.sh makes a hold last 8 seconds here instead of 10 minutes.
import { login, inDays } from "./lib.mjs";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ana = await login("ana");
const bogdan = await login("bogdan");
const book = (person, time) =>
  person("POST", "/reservations", {
    fieldId: 1,
    startsAt: `${inDays(7)}T${time}:00+02:00`,
    minutes: 60,
  });
const statusOf = async (person, id) =>
  (await person("GET", "/reservations")).data.find((r) => r.id === id)
    ?.status ?? "gone";

console.log("1. Ana books 18:00 and disappears without paying");
const first = await book(ana, "18:00");
console.log("   Ana:", first.status, first.data.message);
console.log("   Bogdan wants it now:", (await book(bogdan, "18:00")).status);
await sleep(9000);
const second = await book(bogdan, "18:00");
console.log("   Bogdan, 9 seconds later:", second.status);
if (second.status !== 201) {
  console.log("BUG: a pitch blocked for free, forever");
  process.exit();
}
console.log("SAFE: the unpaid hold ended by itself");

console.log("\n2. Bogdan pays (the provider sends its webhook twice)");
const { url } = (await bogdan("POST", `/reservations/${second.data.id}/pay`))
  .data;
await fetch(url, {
  method: "POST",
  body: new URLSearchParams({ outcome: "paid" }),
  redirect: "manual",
});
await sleep(3000);
console.log("   booking:", await statusOf(bogdan, second.data.id));
const inbox = await (
  await fetch("http://localhost:8025/api/v1/messages")
).json();
console.log("   emails:", inbox.messages.length);

console.log("\n3. Ana forges a webhook for a new hold");
const third = await book(ana, "20:00");
const forged = await ana(
  "POST",
  "/webhooks/payments",
  { type: "payment.paid" },
  {
    "Payment-Signature": `t=${Math.floor(Date.now() / 1000)},v1=${"0".repeat(64)}`,
  },
);
console.log(
  "   answer:",
  forged.status,
  "| booking:",
  await statusOf(ana, third.data.id),
);
