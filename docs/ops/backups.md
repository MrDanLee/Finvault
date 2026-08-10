# Backups y recuperación ante desastres

## Estrategia

- **Frecuencia:** cada 6 horas (cron) con `pg_dump`.
- **Compresión:** gzip, validado antes de publicar el archivo final.
- **Almacenamiento externo:** copia a S3 (un backup en el mismo disco que la BD
  no protege ante fallo de disco).
- **Retención:** 30 días en local; en S3 se aplica política de ciclo de vida.

## Backup

En los VPS, el modo preferido ejecuta `pg_dump` dentro del contenedor PostgreSQL
y no requiere instalar el cliente en el host:

```bash
BACKUP_CONTAINER=finvault-postgres \
BACKUP_DIR=/opt/finvault/backups \
./scripts/backup.sh
```

Para conservar el uso manual existente también se admite una conexión accesible
desde el host:

```bash
DATABASE_URL=postgresql://… S3_BUCKET=finvault-backups ./scripts/backup.sh
```

El dump se escribe primero en un archivo temporal, se valida con `gzip -t` y se
renombra de forma atómica. Al terminar correctamente, la última línea de salida
expone la ruta consumible por otros scripts:

```text
BACKUP_FILE=/opt/finvault/backups/finvault_YYYYMMDD_HHMMSS.sql.gz
```

Cron (cada 6h):

```cron
0 */6 * * * cd /opt/finvault/app && BACKUP_CONTAINER=finvault-postgres BACKUP_DIR=/opt/finvault/backups S3_BUCKET=finvault-backups ./scripts/backup.sh >> /var/log/finvault-backup.log 2>&1
```

## Restauración

```bash
DATABASE_URL=postgresql://… ./scripts/restore.sh backups/finvault_20260617_120000.sql.gz
```

⚠️ Sobrescribe la BD destino. Probar siempre primero en **staging**.

## Pruebas de recuperación (¡importante!)

Un backup no probado no es un backup. Mensualmente:

1. Restaurar el último backup en una BD de staging.
2. Arrancar la app contra ella y correr el smoke test.
3. Medir el **RTO** (tiempo de recuperación) y registrarlo.

## Objetivos

| Métrica | Objetivo |
| ------- | -------- |
| RPO (pérdida máxima de datos) | ≤ 6 h |
| RTO (tiempo de recuperación)  | ≤ 1 h |
