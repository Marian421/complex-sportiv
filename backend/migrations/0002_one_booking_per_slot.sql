-- Up Migration
-- Bookings that already collide can't stay, and must not vanish silently:
-- the first one keeps the slot, the rest move here for an admin to call.
CREATE TABLE reservation_conflicts (LIKE reservations);

WITH ranked AS (
    SELECT id, row_number() OVER (
        PARTITION BY field_id, reservation_date, time_slot_id ORDER BY id
    ) AS position
    FROM reservations
), moved AS (
    DELETE FROM reservations
    WHERE id IN (SELECT id FROM ranked WHERE position > 1)
    RETURNING *
)
INSERT INTO reservation_conflicts SELECT * FROM moved;

ALTER TABLE reservations
    ALTER COLUMN field_id SET NOT NULL,
    ALTER COLUMN time_slot_id SET NOT NULL,
    ADD CONSTRAINT one_booking_per_slot
        UNIQUE (field_id, reservation_date, time_slot_id);

-- The answer we gave to each request, so a repeat gets the same answer.
CREATE TABLE idempotency_keys (
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key VARCHAR(100) NOT NULL,
    request_hash TEXT NOT NULL,
    response JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, key)
);

-- Down Migration
DROP TABLE idempotency_keys;
ALTER TABLE reservations DROP CONSTRAINT one_booking_per_slot;
DROP TABLE reservation_conflicts;
