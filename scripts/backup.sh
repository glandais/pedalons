#!/usr/bin/env bash
# Nightly backup of one deployed environment, pushed to the backup host over the WireGuard tunnel.
#
#   scripts/backup.sh
#
# Updates $BACKUP_REMOTE_PATH/incoming/ on the backup host, which scripts/backup-promote.sh, run by
# root there, then copies into a dated snapshot this host can no longer touch (docs/LEDGER_*.md
# SEC-32). incoming/ holds:
#   postgres.dump.age    pg_dump -Fc of $POSTGRES_DB, encrypted with age
#   minio/               object storage, mirrored in place: only changed objects cross the wire
#   secrets.tar.gz.age   .env, data/keys (JWT keys, FCM service account), data/storage, encrypted
#   MANIFEST             what this snapshot is, and what to rebuild to restore it
#   SHA256SUMS           checksums of the two encrypted archives
#   COMPLETE             the snapshot's name, written last and removed first: promotion waits for it
#
# The dump and the secrets are encrypted to BACKUP_AGE_RECIPIENT, an age public key whose private
# half is kept offline: this host can write a backup but not read one back. Both are encrypted as
# they are produced, so neither ever lies in clear on the staging disk. minio/ is not encrypted
# here — encrypting it would lose the incrementals, and the hard links between snapshots; the
# backup host keeps its backup root on a LUKS volume instead (docs/OPERATIONS.md).
#
# rsync is the ONLY channel. The receiving key is restricted to `command="rrsync <root>"`, so this
# script can neither run a command on the backup host nor touch anything outside its own root — a
# compromise of this production host stops at incoming/: the snapshots are root's, read-only. Three
# consequences shape the code: the dumps are staged locally before being pushed (no remote `cat >`),
# snapshots are made on the backup host, not here, and so is retention (backup-prune.sh).
#
# Reading the minio volume needs root, so this runs from root's crontab.
#
# Configuration lives in $BACKUP_ENV_FILE (default /root/pedalons-backup.env), NOT in .env: the stack
# hands the whole .env to the backend container.
#
# Restore with scripts/restore.sh.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/_backup_common.sh
. "$SCRIPT_DIR/_backup_common.sh"

cd "$REPO_ROOT"
load_env
require_vars ENV_NAME POSTGRES_DB BACKUP_REMOTE BACKUP_REMOTE_PATH BACKUP_AGE_RECIPIENT

# Serialize runs: two backups pushing into incoming/ at once would interleave their files.
LOCK_FILE="${BACKUP_LOCK_FILE:-/var/lock/pedalons-backup-${ENV_NAME}.lock}"
exec 9>"$LOCK_FILE"
flock -n 9 || die "another backup is already running ($LOCK_FILE)"

# The whole run is captured: it becomes the body of the Healthchecks ping, so a failure arrives with
# its own log rather than a bare "did not run". tee keeps a manual run readable at the same time.
RUN_LOG="$(mktemp "/tmp/pedalons-backup-${ENV_NAME}.XXXXXX")"
exec 3>&1 4>&2
exec > >(tee -a "$RUN_LOG") 2>&1

# Restoring the original descriptors makes tee see EOF; `wait` then guarantees it has flushed before
# the log is read as a ping body. Without this the alert can carry a truncated tail.
flush_log() {
  exec 1>&3 2>&4
  wait 2>/dev/null || true
}

STAMP="$(date -u +%Y-%m-%dT%H%M%SZ)"
STAGE="${BACKUP_STAGE_DIR:-/var/backups/pedalons}/$ENV_NAME"

finish_failed() {
  local rc=$?
  ((rc == 0)) && return 0
  log "backup FAILED (exit $rc)"
  flush_log
  hc_ping "/fail" "$RUN_LOG"
  rm -f "$RUN_LOG"
}
trap finish_failed EXIT

INCOMING="$(remote_url incoming)"

hc_ping "/start"
log "backing up $ENV_NAME to $INCOMING (snapshot $STAMP)"

# Checked before anything is dumped: a run that cannot encrypt must fail, never push clear text.
# Encrypting an empty input is what validates the recipient — age rejects a malformed key there.
command -v age >/dev/null || die "age is not installed (apt install age)"
[[ "$BACKUP_AGE_RECIPIENT" == age1* ]] || die "BACKUP_AGE_RECIPIENT must be an age public key (age1...)"
age -r "$BACKUP_AGE_RECIPIENT" </dev/null >/dev/null || die "BACKUP_AGE_RECIPIENT is not a valid age recipient"

POSTGRES_CID="$(require_container postgres)"
require_container minio >/dev/null

rm -rf "$STAGE"
mkdir -p "$STAGE"
chmod 700 "$STAGE"

# --- 1. PostgreSQL ----------------------------------------------------------
#
# Postgres BEFORE minio, on purpose: AssetService uploads to S3 and only then persists the row, so a
# file landing mid-backup leaves an orphan object (harmless) rather than a row pointing at a missing
# object. pg_dump runs in a single transaction, so the dump is consistent without stopping anything.
# Credentials are read from the container's own environment — never typed into this shell.
# The dump is piped straight into age: pipefail fails the run if pg_dump fails. The size floor is
# only a sanity check — age wraps even an empty input in ~200 bytes, and a real dump is megabytes.
DUMP_FILE="postgres.dump.age"
log "dumping postgres ($POSTGRES_DB)"
docker exec -i "$POSTGRES_CID" \
  sh -c 'pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  | age -r "$BACKUP_AGE_RECIPIENT" > "$STAGE/$DUMP_FILE"
DUMP_SIZE="$(stat -c %s "$STAGE/$DUMP_FILE")"
((DUMP_SIZE > 1024)) || die "$DUMP_FILE is only $DUMP_SIZE bytes — the dump is empty"
log "postgres dump (encrypted): $DUMP_SIZE bytes"

# --- 2. Secrets -------------------------------------------------------------
#
# Small but decisive: without data/keys every session and passkey is void and push stops (the FCM
# service account lives there too), and without ENCRYPTION_KEY the stored Karoo/Garmin tokens can
# no longer be decrypted, nor the members' messages without MESSAGES_ENCRYPTION_KEY.
# data/storage is included even though nothing writes there today — it is a few kilobytes.
log "archiving secrets"
SECRET_PATHS=(.env data/keys)
[[ -d data/storage ]] && SECRET_PATHS+=(data/storage)

SECRETS_FILE="secrets.tar.gz.age"
tar -czf - "${SECRET_PATHS[@]}" | age -r "$BACKUP_AGE_RECIPIENT" > "$STAGE/$SECRETS_FILE"
chmod 600 "$STAGE/$DUMP_FILE" "$STAGE/$SECRETS_FILE"

# --- 3. MANIFEST ------------------------------------------------------------
#
# Images are not backed up. This is what tells a restore which commit to rebuild.
log "writing MANIFEST"
{
  echo "snapshot=$STAMP"
  echo "env_name=$ENV_NAME"
  echo "host=$(hostname)"
  echo "repo=$REPO_ROOT"
  # -c safe.directory: the checkout belongs to the deploy user, this script runs as root, and git
  # refuses "dubious ownership" by default — which would silently reduce the commit to "unknown".
  echo "git_commit=$(git -c safe.directory="$REPO_ROOT" -C "$REPO_ROOT" rev-parse HEAD 2>/dev/null || echo unknown)"
  echo "git_branch=$(git -c safe.directory="$REPO_ROOT" -C "$REPO_ROOT" rev-parse --abbrev-ref HEAD 2>/dev/null || echo unknown)"
  echo "postgres_db=$POSTGRES_DB"
  echo "postgres_image=$(image_of "$POSTGRES_CID")"
  echo "backend_image=$(image_of "$(container_of backend)")"
  echo "frontend_image=$(image_of "$(container_of frontend)")"
  echo "encryption=age"
  echo "postgres_dump_file=$DUMP_FILE"
  echo "postgres_dump_bytes=$DUMP_SIZE"
  echo "secrets_file=$SECRETS_FILE"
} > "$STAGE/MANIFEST"
(cd "$STAGE" && sha256sum "$DUMP_FILE" "$SECRETS_FILE" > SHA256SUMS)

# --- 4. Push ----------------------------------------------------------------
#
# The previous run's COMPLETE goes first: until this run writes its own, incoming/ is a mix of two
# runs, and backup-promote.sh must not take it for a snapshot. An empty source with only COMPLETE
# included is how rsync deletes one file — the only removal the restricted key allows.
EMPTY="$STAGE/.empty"
mkdir -p "$EMPTY"
log "withdrawing the previous COMPLETE marker"
rsync_remote -r --delete --mkpath --include=/COMPLETE --exclude='*' "$EMPTY/" "$INCOMING/"
rmdir "$EMPTY"

log "pushing dump, secrets and manifest"
rsync_remote -a "$STAGE"/ "$INCOMING/"

# --- 5. MinIO ---------------------------------------------------------------
#
# rsync of the raw volume into incoming/minio: only changed objects cross the wire, --delete drops
# the ones MinIO deleted. The hard links that make each dated snapshot cost only its delta are made
# by backup-promote.sh, on the backup host.
#
# MinIO stages writes in .minio.sys/tmp/ and renames them into place, so copying a live volume never
# catches a half-written object — which is what makes backing it up without stopping MinIO sound.
MINIO_PATH="$(minio_mountpoint)"

sync_minio() {
  # .minio.sys/tmp is MinIO's staging area: files appear and disappear there continuously, and
  # rsync rightly refuses them ("failed verification -- update discarded", exit 23). It holds
  # nothing a restore needs — MinIO recreates it — so it is excluded, while the rest of
  # .minio.sys (format.json, bucket metadata) is not: without it MinIO does not recognise its data.
  rsync_remote -a --numeric-ids --delete --mkpath \
    --exclude="/.minio.sys/tmp/**" --exclude="/.minio.sys/tmp.old/**" \
    "$MINIO_PATH/" "$INCOMING/minio/"
}

log "syncing minio from $MINIO_PATH"
set +e
sync_minio
RSYNC_RC=$?
# 23/24 mean files changed or vanished mid-run — an upload landing during the backup. A second pass
# picks up what the first one missed instead of failing the night's backup over it.
if ((RSYNC_RC == 23 || RSYNC_RC == 24)); then
  log "rsync exit $RSYNC_RC (files changed during the transfer) — second pass"
  sync_minio
  RSYNC_RC=$?
fi
set -e
case "$RSYNC_RC" in
  0) ;;
  24) log "rsync: some files vanished during the transfer (exit 24) — tolerated" ;;
  *) die "rsync of minio failed (exit $RSYNC_RC)" ;;
esac

# --- 6. Seal ----------------------------------------------------------------
#
# Last write of the run: backup-promote.sh promotes incoming/ only once COMPLETE names the snapshot
# its MANIFEST describes.
printf '%s\n' "$STAMP" > "$STAGE/COMPLETE"
rsync_remote -a "$STAGE/COMPLETE" "$INCOMING/COMPLETE"

# The staged archives are encrypted, but there is no reason to keep them; they have done their job.
rm -rf "$STAGE"

log "backup complete: $INCOMING, promoted to $STAMP by backup-promote.sh on the backup host"
trap - EXIT
flush_log
hc_ping "" "$RUN_LOG"
rm -f "$RUN_LOG"
