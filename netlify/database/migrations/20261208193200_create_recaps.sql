-- YearKeep 2026 schema. Applied automatically by Netlify on deploy.
CREATE TABLE IF NOT EXISTS recaps (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  handle          TEXT NOT NULL DEFAULT '',
  headline        TEXT NOT NULL DEFAULT '',
  edit_token_hash TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS moments (
  id          BIGSERIAL PRIMARY KEY,
  recap_id    TEXT NOT NULL REFERENCES recaps(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  category    TEXT NOT NULL DEFAULT 'Life',
  month       SMALLINT NOT NULL CHECK (month BETWEEN 1 AND 12),
  metric_label TEXT NOT NULL DEFAULT '',
  metric_value DOUBLE PRECISION,
  note        TEXT NOT NULL DEFAULT '',
  highlight   BOOLEAN NOT NULL DEFAULT FALSE,
  position    SMALLINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS moments_recap_idx ON moments (recap_id, month, position);
CREATE INDEX IF NOT EXISTS recaps_created_idx ON recaps (created_at DESC);
