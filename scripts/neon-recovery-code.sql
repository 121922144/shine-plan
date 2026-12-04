-- Additive migration: existing backups and recovery-code hashes remain unchanged.
-- Encrypted codes are filled only by their authenticated device owners.
ALTER TABLE schedule_backups ADD COLUMN IF NOT EXISTS code_ciphertext TEXT;
