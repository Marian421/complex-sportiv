// Demo data for a local database. Safe to run twice.
const bcrypt = require("bcrypt");
const pool = require("../db");

const users = [
  ["Admin Demo", "admin@example.com", "admin"],
  ["Ana Demo", "ana@example.com", "user"],
  ["Bogdan Demo", "bogdan@example.com", "user"],
];
const fields = [
  ["Teren 1", "Synthetic grass, floodlights", "Bacau, Str. Stadionului", 120],
  ["Teren 2", "Indoor, heated", "Bacau, Str. Stadionului", 160],
];

const seed = async () => {
  const password = await bcrypt.hash("demo1234", 10);
  for (const [name, email, role] of users) {
    await pool.query(
      `INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING`,
      [name, email, password, role],
    );
  }
  for (const field of fields) {
    await pool.query(
      `INSERT INTO fields (name, description, location, price_per_hour)
       SELECT $1::text, $2, $3, $4
       WHERE NOT EXISTS (SELECT 1 FROM fields WHERE name = $1::text)`,
      field,
    );
  }
  await pool.query(
    `INSERT INTO opening_hours
     SELECT f.id, d, '10:00', '22:00' FROM fields f, generate_series(1, 7) d
     ON CONFLICT DO NOTHING`,
  );
  console.log("Seeded. Log in as ana@example.com / demo1234 (or admin@...)");
};

seed().finally(() => pool.end());
