ALTER TABLE calendario
  ADD COLUMN IF NOT EXISTS limite_alunos INTEGER
    CHECK (limite_alunos IS NULL OR limite_alunos > 0);

CREATE TABLE IF NOT EXISTS calendario_participante (
  calendario_id INTEGER NOT NULL
    REFERENCES calendario (id_calendario) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL
    REFERENCES usuario (id_usuario) ON DELETE CASCADE,
  inscrito_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (calendario_id, usuario_id)
);

CREATE INDEX IF NOT EXISTS calendario_participante_usuario_idx
  ON calendario_participante (usuario_id, calendario_id);

ALTER TABLE calendario_participante ENABLE ROW LEVEL SECURITY;
