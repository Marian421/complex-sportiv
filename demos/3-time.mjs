// What does the system know about time?
import { login, inDays } from "./lib.mjs";

const ana = await login("ana");
const bogdan = await login("bogdan");

// Works on both versions of the API: fixed slots before, real times after.
const old = (await ana("GET", "/reservations")).status === 404;
const book = (person, day, time, minutes) =>
  old
    ? person("POST", `/fields/book/1/1?date=${inDays(day)}`)
    : person("POST", "/reservations", {
        fieldId: 1,
        startsAt: `${inDays(day)}T${time}:00+02:00`,
        minutes,
      });
const show = (label, res) =>
  console.log(label.padEnd(44), res.status, res.data.message ?? "");

const past = await book(ana, -2, "18:00", 90);
show("Ana books the day before yesterday", past);
console.log(past.status === 201 ? "BUG: booked in the past" : "SAFE: refused");

if (old) {
  console.log("\nOnly 8 fixed slots exist: 18:00-19:00 can't be expressed.");
} else {
  console.log();
  show("Ana    18:00-19:30", await book(ana, 5, "18:00", 90));
  show(
    "Bogdan 19:00-20:00 (overlaps by 30 min)",
    await book(bogdan, 5, "19:00", 60),
  );
  show(
    "Bogdan 19:30-20:30 (starts when Ana ends)",
    await book(bogdan, 5, "19:30", 60),
  );
  show(
    "Bogdan 21:30-23:00 (closes at 22:00)",
    await book(bogdan, 5, "21:30", 90),
  );

  console.log("\nThe same 18:00 in Bacau, as the server stores it (UTC):");
  for (const date of ["2027-01-15", "2027-07-15"]) {
    const { data } = await ana(
      "GET",
      `/fields/1/availability?date=${date}&minutes=60`,
    );
    console.log(" ", date, "18:00 ->", data[16].starts_at);
  }
}
