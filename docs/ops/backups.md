# Backups y recuperación verificable

## Objetivos operativos

Estos valores son objetivos, no garantías verificadas en los VPS:

| Métrica | Objetivo operativo |
| --- | --- |
| RPO (pérdida máxima de datos) | ≤ 6 horas |
| RTO (tiempo de recuperación) | ≤ 1 hora |

Un backup no probado mediante una restauración completa no cuenta como
recuperación verificada.

## Artefactos

Cada ejecución correcta genera, con permisos restringidos por `umask 077`:

- `finvault_<timestamp UTC>_<pid>.sql.gz`: dump comprimido;
- `.sql.gz.sha256`: checksum SHA-256;
- `.sql.gz.metadata`: timestamp UTC, hostname, entorno, tamaño, checksum y nombre.

El dump y sus sidecars se escriben como temporales y se publican mediante
`rename`. La última línea de una ejecución correcta es
`BACKUP_FILE=<ruta>`, contrato consumido por `scripts/deploy.sh`.

## Crear un backup

En un VPS, `pg_dump` se ejecuta dentro del contenedor y no se instala en el host:

```bash
cd /opt/finvault/app
BACKUP_CONTAINER=finvault-postgres \
BACKUP_ENVIRONMENT=staging \
BACKUP_DIR=/opt/finvault/backups \
bash ./scripts/backup.sh
```

Para producción se usa `BACKUP_ENVIRONMENT=production`. El modo manual mediante
`DATABASE_URL` sigue disponible para destinos accesibles desde el host.

Antes de cualquier migración, `scripts/deploy.sh` exige un backup correcto,
propaga `staging` o `production` como entorno de metadatos, consume
`BACKUP_FILE`, comprueba su existencia y repite `gzip -t`.

## Lock y retención

El lock predeterminado es `$BACKUP_DIR/.backup.lock` y usa `flock -n`. Dos
backups del mismo directorio no pueden ejecutarse simultáneamente. El kernel
libera el lock al terminar el proceso o tras un crash; el archivo puede quedar,
pero no representa por sí solo un lock activo.

`RETENTION_DAYS` vale `30` por defecto y elimina dumps y sidecars locales más
antiguos. Conviene ejecutar el backup cada seis horas mediante cron o un timer de
systemd.

## S3 opcional

Si `S3_BUCKET` está definido, se suben el dump, checksum y metadatos. Si falta
`aws` o falla cualquier subida, el script termina con código `4`; el backup
local válido y sus sidecars se conservan y no se ejecuta la retención en esa
ejecución. Debe investigarse el fallo remoto antes de depender de ese backup
como copia externa.

No se almacenan credenciales S3 en Git ni se muestran en logs.

## Restaurar

La restauración nunca infiere el destino y requiere el flag deliberado
`--confirm-restore`. Para un contenedor PostgreSQL aislado:

```bash
RESTORE_CONTAINER=finvault-recovery-audit-postgres \
bash ./scripts/restore.sh --confirm-restore \
  /opt/finvault/backups/finvault_YYYYMMDDTHHMMSSZ_PID.sql.gz
```

También admite `DATABASE_URL`, pero se debe definir exactamente uno de los dos
destinos. La URL nunca se imprime. Antes de ejecutar SQL, el script valida gzip
y, cuando existe, el checksum de `.sha256` o `.metadata`. Un backup legado sin
checksum produce una advertencia explícita.

## Códigos de salida

| Script | Código | Significado |
| --- | ---: | --- |
| Backup | `2` | Configuración o herramienta requerida no válida. |
| Backup | `3` | Fallo de dump, compresión o integridad local. |
| Backup | `4` | Fallo S3; la copia local válida se conserva. |
| Backup | `5` | Ya existe otro backup activo para el mismo lock. |
| Restore | `2` | Uso, confirmación, destino o herramienta no válidos. |
| Restore | `3` | Gzip corrupto. |
| Restore | `4` | Checksum inválido o inconsistente. |
| Restore | `5` | PostgreSQL rechazó o no completó la restauración. |

## Validación periódica en staging

Al menos mensualmente y después de cambios relevantes del esquema:

1. Seleccionar el backup y copiar también sus sidecars.
2. Crear un PostgreSQL aislado, nunca la base activa de staging o producción.
3. Ejecutar restore con `--confirm-restore` y destino explícito.
4. Verificar datos conocidos y arrancar la aplicación contra la copia aislada.
5. Ejecutar smoke tests y registrar fecha, resultado, RPO observado y RTO.
6. Eliminar exclusivamente los recursos aislados.

## Fallos y corrupción

- Si `gzip -t` o SHA-256 falla, no restaurar ni sobrescribir sidecars: aislar el
  artefacto, buscar otra copia y registrar el incidente.
- Si S3 falla, conservar el backup local, reparar la copia externa y repetir la
  subida de los tres artefactos.
- Si una restauración falla parcialmente, descartar la base aislada y repetir
  desde cero; no asumir que el destino es utilizable.
- Nunca restaurar automáticamente tras un rollback de aplicación. Un rollback
  de imagen no revierte el esquema de base de datos.
