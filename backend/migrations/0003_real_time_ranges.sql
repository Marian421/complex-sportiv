-- Up Migration
CREATE EXTENSION IF NOT EXISTS btree_gist; -- lets one index hold "=" and "&&"

ALTER TABLE fields
    ADD COLUMN timezone TEXT NOT NULL DEFAULT 'Europe/Bucharest',
    ADD COLUMN deleted_at TIMESTAMPTZ;

CREATE TABLE opening_hours (
    field_id INT NOT NULL REFERENCES fields(id) ON DELETE CASCADE,
    weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 1 AND 7), -- 1 = Monday
    opens TIME NOT NULL,
    closes TIME NOT NULL, -- '24:00' means midnight
    CHECK (opens < closes),
    PRIMARY KEY (field_id, weekday)
);
INSERT INTO opening_hours
SELECT f.id, d, '10:00', '22:00' FROM fields f, generate_series(1, 7) d;

-- One column that says exactly when, instead of a date plus a slot number.
ALTER TABLE reservations
    ADD COLUMN during TSTZRANGE,
    ADD COLUMN price DECIMAL(10,2);

UPDATE reservations r
SET during = tstzrange(
        (r.reservation_date + t.start_time) AT TIME ZONE f.timezone,
        (r.reservation_date + t.end_time) AT TIME ZONE f.timezone),
    price = f.price_per_hour * EXTRACT(EPOCH FROM t.end_time - t.start_time) / 3600
FROM time_slots t, fields f
WHERE t.id = r.time_slot_id AND f.id = r.field_id;

ALTER TABLE reservations
    ALTER COLUMN during SET NOT NULL,
    ALTER COLUMN price SET NOT NULL,
    DROP COLUMN reservation_date, -- also drops the UNIQUE from 0002
    DROP COLUMN time_slot_id,
    ADD CONSTRAINT no_overlap EXCLUDE USING gist (field_id WITH =, during WITH &&),
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    DROP CONSTRAINT reservations_created_by_fkey,
    ADD CONSTRAINT reservations_created_by_fkey
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX reservations_by_user ON reservations (user_id);

DROP TABLE time_slots;

ALTER TABLE reset_password
    ALTER COLUMN expires_at TYPE TIMESTAMPTZ USING expires_at AT TIME ZONE 'UTC',
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';

-- No down migration: real times can't be squeezed back into eight slots.
-- Going back means restoring the backup taken before this ran.
