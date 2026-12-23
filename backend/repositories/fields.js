const pool = require("../db");

exports.findAll = async () =>
  (await pool.query("SELECT * FROM fields ORDER BY id")).rows;

exports.create = async (field) => {
  const { rows } = await pool.query(
    `INSERT INTO fields (name, description, location, price_per_hour, image_path)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [
      field.name,
      field.description,
      field.location,
      field.price_per_hour,
      field.image_path,
    ],
  );
  return rows[0];
};

exports.remove = async (id) => {
  const { rows } = await pool.query(
    "DELETE FROM fields WHERE id = $1 RETURNING *",
    [id],
  );
  return rows[0];
};
