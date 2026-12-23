// Postgres reports which rule was broken with a code:
// https://www.postgresql.org/docs/current/errcodes-appendix.html
module.exports = {
  UNIQUE_VIOLATION: "23505",
  FOREIGN_KEY_VIOLATION: "23503",
};
