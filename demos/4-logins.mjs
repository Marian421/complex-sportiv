// Guessing passwords, and a copied login cookie.
import { API, client, login } from "./lib.mjs";

const guess = client();
const count = {};
const started = Date.now();
for (let i = 0; i < 40; i++) {
  const { status } = await guess("POST", "/auth/login", {
    email: "bogdan@example.com",
    password: `guess-${i}`,
  });
  count[status] = (count[status] || 0) + 1;
}
console.log(`40 password guesses in ${Date.now() - started} ms:`, count);
console.log(count[429] ? "SAFE: stopped" : "BUG: guess as long as you like");

// Someone copies Ana's cookie. Ana notices and logs out.
const res = await fetch(`${API}/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "ana@example.com", password: "demo1234" }),
});
const cookie = res.headers.getSetCookie()[0].split(";")[0];
const me = async () =>
  (await fetch(`${API}/auth/me`, { headers: { cookie } })).status;
console.log("\nThief uses the copied cookie:          ", await me());
await fetch(`${API}/auth/logout`, { method: "POST", headers: { cookie } });
const after = await me();
console.log("Ana logs out, thief tries again:       ", after);
console.log(after === 401 ? "SAFE: the login is gone" : "BUG: still logged in");

// The same popular page, 300 times.
const ana = await login("ana");
const times = [];
for (let i = 0; i < 300; i++) {
  const t = performance.now();
  await ana("GET", "/fields/1/availability?date=2030-01-15&minutes=60");
  times.push(performance.now() - t);
}
times.sort((a, b) => a - b);
console.log(`\nAvailability, 300 requests: median ${times[150].toFixed(1)} ms`);
