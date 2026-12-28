CREATE TABLE IF NOT EXISTS memories (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(35) NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 35),
  message VARCHAR(220) NOT NULL CHECK (char_length(trim(message)) BETWEEN 1 AND 220),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_memories_created_at
  ON memories (created_at DESC, id DESC);
