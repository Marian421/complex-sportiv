// Can Bogdan cancel Ana's booking?
import { login, inDays } from "./lib.mjs";

const ana = await login("ana");
const bogdan = await login("bogdan");
const date = inDays(3);

console.log(`Ana books field 1, slot 1 on ${date}`);
console.log(
  "  ->",
  (await ana("POST", `/fields/book/1/1?date=${date}`)).status,
);
const mine = (await ana("GET", "/fields/reservations-history")).data;
const { id } = mine.at(-1);

console.log(`Bogdan sends DELETE /fields/cancel-reservation/${id}`);
const res = await bogdan("DELETE", `/fields/cancel-reservation/${id}`);
console.log("  ->", res.status, JSON.stringify(res.data));

const left = (await ana("GET", "/fields/reservations-history")).data;
console.log(
  left.some((r) => r.id === id)
    ? "SAFE: Ana still has her booking"
    : "BUG: Ana's booking is gone",
);
