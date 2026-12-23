-- Up Migration
-- Work to do after a request. A row is added in the same transaction as the
-- change it belongs to, so there's never a booking without its email, or an
-- email for a booking that was rolled back.
CREATE TABLE outbox (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    type TEXT NOT NULL,
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    enqueued_at TIMESTAMPTZ,
    done_at TIMESTAMPTZ,
    failed_at TIMESTAMPTZ, -- gave up after all attempts: a person must look
    last_error TEXT
);
-- Only unfinished rows are in the index, so it stays small forever.
CREATE INDEX outbox_waiting ON outbox (id) WHERE done_at IS NULL AND failed_at IS NULL;

-- Down Migration
DROP TABLE outbox;
