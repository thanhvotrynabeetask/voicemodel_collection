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

CREATE TABLE IF NOT EXISTS eval_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  scale_max INT NOT NULL CHECK (scale_max IN (3, 5, 10)),
  models_json JSONB NOT NULL,
  criteria_json JSONB NOT NULL,
  raw_markdown TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'submitted', 'closed')),
  expires_at TIMESTAMPTZ NOT NULL,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_eval_forms_created_at
  ON eval_forms (created_at DESC);

CREATE TABLE IF NOT EXISTS eval_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eval_form_id UUID NOT NULL REFERENCES eval_forms(id) ON DELETE CASCADE,
  reviewer_name TEXT,
  scores_json JSONB NOT NULL,
  note TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_eval_submissions_form_id
  ON eval_submissions (eval_form_id);
