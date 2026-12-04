-- Account schedules are additive; never overwrite anonymous device snapshots.
CREATE TABLE IF NOT EXISTS account_timetables (
  user_id TEXT PRIMARY KEY,
  slots_json TEXT NOT NULL,
  revision BIGINT NOT NULL DEFAULT 1 CHECK (revision > 0)
);
CREATE TABLE IF NOT EXISTS account_devices (
  device_id TEXT PRIMARY KEY REFERENCES devices(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES account_timetables(user_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_account_devices_user_id ON account_devices(user_id);
