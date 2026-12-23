-- Up Migration
--            pay in time
--   held ----------------> confirmed
--    | \                      |
--    |  \ cancel              | cancel (money goes back)
--    |   `-------> cancelled <'
--    | 10 minutes pass
--    `-----------> expired
ALTER TABLE reservations
    ADD COLUMN status TEXT NOT NULL DEFAULT 'confirmed'
        CHECK (status IN ('held', 'confirmed', 'cancelled', 'expired')),
    ADD COLUMN hold_expires_at TIMESTAMPTZ,
    ADD CONSTRAINT held_has_end CHECK (status <> 'held' OR hold_expires_at IS NOT NULL),
    DROP CONSTRAINT no_overlap,
    -- Only live bookings block the calendar
    ADD CONSTRAINT no_overlap EXCLUDE USING gist (field_id WITH =, during WITH &&)
        WHERE (status IN ('held', 'confirmed'));
ALTER TABLE reservations ALTER COLUMN status DROP DEFAULT;
CREATE INDEX reservations_held ON reservations (hold_expires_at) WHERE status = 'held';

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id INT NOT NULL UNIQUE REFERENCES reservations(id) ON DELETE CASCADE,
    amount DECIMAL(10,2) NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'paid', 'refund_due', 'refunded')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Every webhook we have handled, so a repeat can be recognised.
CREATE TABLE webhook_events (
    id TEXT PRIMARY KEY,
    received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Down Migration
DROP TABLE webhook_events, payments;
DELETE FROM reservations WHERE status <> 'confirmed';
DROP INDEX reservations_held;
ALTER TABLE reservations
    DROP CONSTRAINT no_overlap,
    DROP CONSTRAINT held_has_end,
    DROP COLUMN status,
    DROP COLUMN hold_expires_at,
    ADD CONSTRAINT no_overlap EXCLUDE USING gist (field_id WITH =, during WITH &&);
