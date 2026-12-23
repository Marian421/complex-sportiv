// 50 people press "Book" on the same slot at the same moment.
import { login, inDays } from "./lib.mjs";

const people = await Promise.all([login("ana"), login("bogdan")]);
const date = inDays(4);

const answers = await Promise.all(
  Array.from({ length: 50 }, (_, i) =>
    people[i % 2]("POST", `/fields/book/1/2?date=${date}`),
  ),
);
const count = {};
for (const { status } of answers) count[status] = (count[status] || 0) + 1;
console.log("50 requests for ONE slot, answers by status:", count);

let rows = 0;
for (const person of people) {
  const { data } = await person("GET", "/fields/reservations-history");
  rows += data.filter((r) => r.slot_name.startsWith("11:30")).length;
}
console.log("Bookings now in the database for that slot:", rows);
console.log(rows === 1 ? "SAFE: one winner" : `BUG: ${rows} teams, one pitch`);

// The network drops the answer and the browser sends the same booking again.
const key = crypto.randomUUID();
const press = () =>
  people[0]("POST", `/fields/book/2/3?date=${date}`, undefined, {
    "Idempotency-Key": key,
  });
const [first, retry] = [await press(), await press()];
console.log("\nSame request sent twice:", first.status, "then", retry.status);
console.log(
  retry.status === 201
    ? `SAFE: the retry got the same booking (id ${first.data.id} = ${retry.data.id})`
    : "BUG: Ana has her booking but is told the slot is unavailable",
);
