-- Up Migration
-- Which request asked for this job, so its log lines and trace can be linked.
ALTER TABLE outbox ADD COLUMN context JSONB NOT NULL DEFAULT '{}';

-- Down Migration
ALTER TABLE outbox DROP COLUMN context;
