-- Columna tsvector generada a partir de descripción + notas para búsqueda
-- full-text, e índice GIN para que las consultas sean rápidas.
ALTER TABLE "transactions"
  ADD COLUMN "search_vector" tsvector
  GENERATED ALWAYS AS (
    to_tsvector('simple', coalesce("description", '') || ' ' || coalesce("notes", ''))
  ) STORED;

CREATE INDEX "transactions_search_idx" ON "transactions" USING GIN ("search_vector");
