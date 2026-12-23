-- Up Migration
-- 0003 dropped time_slots, so a conflict row said "slot 6" and nobody could
-- tell when that was. A new migration instead of editing 0003: databases that
-- already ran 0003 would never see the edit.
ALTER TABLE reservation_conflicts ADD COLUMN during TSTZRANGE;
UPDATE reservation_conflicts c
SET during = tstzrange(
        (c.reservation_date + s.start_time) AT TIME ZONE f.timezone,
        (c.reservation_date + s.start_time + INTERVAL '90 minutes') AT TIME ZONE f.timezone)
FROM fields f, (VALUES (1, TIME '10:00'), (2, '11:30'), (3, '13:00'), (4, '14:30'),
                       (5, '16:00'), (6, '17:30'), (7, '19:00'), (8, '20:30')) s (id, start_time)
WHERE f.id = c.field_id AND s.id = c.time_slot_id;

-- Down Migration
ALTER TABLE reservation_conflicts DROP COLUMN during;
