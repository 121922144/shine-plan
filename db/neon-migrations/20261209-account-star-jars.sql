-- Apply to the intended Neon environment before enabling account star jar sync.
CREATE TABLE IF NOT EXISTS account_star_jars (
  user_id text PRIMARY KEY,
  state_json text NOT NULL,
  revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
  backup_json text,
  backed_up_at bigint,
  CHECK ((backup_json IS NULL) = (backed_up_at IS NULL))
);
