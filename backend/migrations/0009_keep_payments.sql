-- Up Migration
-- Deleting an account used to delete its payments too. Money that arrived a
-- moment later had no row to belong to, so nobody would have returned it.
-- From now on the person is erased, but the rows stay.
ALTER TABLE users ADD COLUMN deleted_at TIMESTAMPTZ;

-- Which job made this link: a retry of the same job may make a new one
ALTER TABLE reset_password ADD COLUMN job_id BIGINT;

-- Down Migration
ALTER TABLE reset_password DROP COLUMN job_id;
ALTER TABLE users DROP COLUMN deleted_at;
