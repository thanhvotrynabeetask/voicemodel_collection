CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS voice_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  link TEXT,
  sample_key TEXT,
  sample_name TEXT,
  sample_mime TEXT,
  sample_size BIGINT,
  sample_female_key TEXT,
  sample_female_name TEXT,
  sample_female_mime TEXT,
  sample_female_size BIGINT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Safe migration for existing databases created before dual audio support
ALTER TABLE voice_models
  ADD COLUMN IF NOT EXISTS sample_female_key TEXT,
  ADD COLUMN IF NOT EXISTS sample_female_name TEXT,
  ADD COLUMN IF NOT EXISTS sample_female_mime TEXT,
  ADD COLUMN IF NOT EXISTS sample_female_size BIGINT;

CREATE INDEX IF NOT EXISTS idx_voice_models_updated_at
  ON voice_models (updated_at DESC);

CREATE TABLE IF NOT EXISTS sample_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sample_notes_updated_at
  ON sample_notes (updated_at DESC);
