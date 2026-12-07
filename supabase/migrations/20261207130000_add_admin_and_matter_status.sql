ALTER TABLE usuario
  ADD COLUMN IF NOT EXISTS administrador BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE usuario
  ADD COLUMN IF NOT EXISTS suspenso BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE materias
  ADD COLUMN IF NOT EXISTS ativa BOOLEAN NOT NULL DEFAULT TRUE;

INSERT INTO monitor_materias (monitor_id, materia_id)
SELECT id_monitor, materia_id
FROM monitor
WHERE materia_id IS NOT NULL
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS materias_ativas_nome_idx
  ON materias (lower(nome))
  WHERE ativa = TRUE;
