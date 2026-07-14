-- Esquema de la base de datos D1 para Radar de Opiniones IA.
CREATE TABLE IF NOT EXISTS opiniones (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  texto       TEXT    NOT NULL,
  sentimiento TEXT    NOT NULL,
  tema        TEXT,
  urgente     INTEGER NOT NULL DEFAULT 0,
  creado      TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_opiniones_sent ON opiniones (sentimiento);
