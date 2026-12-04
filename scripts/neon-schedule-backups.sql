-- A manual snapshot is independent of the active timetable and reminder data.
-- Keep the hash for recovery lookup and device-key-encrypted code for owner access.
CREATE TABLE IF NOT EXISTS schedule_backups (
  device_id TEXT PRIMARY KEY REFERENCES devices(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL UNIQUE,
  code_ciphertext TEXT,
  slots_json TEXT NOT NULL,
  backed_up_at BIGINT NOT NULL
);
ALTER TABLE schedule_backups ADD COLUMN IF NOT EXISTS code_ciphertext TEXT;

