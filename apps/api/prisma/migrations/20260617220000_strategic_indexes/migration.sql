-- Índice compuesto que cubre el filtro por usuario y el orden de la paginación
-- por cursor (date DESC, id DESC): permite Index Scan sin Sort.
CREATE INDEX "transactions_userId_date_id_idx" ON "transactions"("userId", "date", "id");

-- Índice para las estadísticas agrupadas por categoría dentro de un rango.
CREATE INDEX "transactions_userId_categoryId_date_idx" ON "transactions"("userId", "categoryId", "date");
