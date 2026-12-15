-- Separate, revocable, read-only credentials for the iOS timetable widget.
CREATE TABLE IF NOT EXISTS account_widget_tokens (
  user_id TEXT PRIMARY KEY REFERENCES account_timetables(user_id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at BIGINT NOT NULL
);
