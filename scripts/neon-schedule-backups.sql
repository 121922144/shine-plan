-- A manual snapshot is independent of the active timetable and reminder data.
-- Store only the SHA-256 hash of the private recovery code.
CREATE TABLE IF NOT EXISTS schedule_backups (
  device_id TEXT PRIMARY KEY REFERENCES devices(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL UNIQUE,
  slots_json TEXT NOT NULL,
  backed_up_at BIGINT NOT NULL
);

