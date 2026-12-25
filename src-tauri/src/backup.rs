//! Backup and restore of everything on this computer: profiles, progress, rewards,
//! projects and the grown-up settings (including the PIN).
//!
//! A backup is a plain SQLite file written with `VACUUM INTO`, so it is consistent even
//! while the app is running. Restoring copies a checked backup into the open database
//! with SQLite's backup API, after saving a safety copy of what was there before.
//!
//! The web edition (web.rs) reads and writes the same files, so a child's progress can move
//! between a browser and the app.

#[cfg(not(target_arch = "wasm32"))]
use std::path::Path;

use rusqlite::Connection;
#[cfg(not(target_arch = "wasm32"))]
use rusqlite::{MAIN_DB, OpenFlags, params};
use serde::Serialize;
use ts_rs::TS;

use crate::db;
use crate::error::{AppError, AppResult, invalid};

/// The file extension grown-ups see in the save and open dialogs.
#[cfg_attr(target_arch = "wasm32", allow(dead_code))]
pub const EXTENSION: &str = "daik";

/// What a backup holds, shown before a grown-up confirms a restore.
#[derive(Debug, Clone, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct BackupSummary {
    pub file_name: String,
    /// Nicknames of the children in the backup.
    pub children: Vec<String>,
    pub lessons_completed: u32,
    /// When the newest progress in the backup was made (RFC 3339), if any.
    pub last_activity: Option<String>,
}

/// Writes a consistent copy of the database to `dest`, replacing any file already there.
#[cfg(not(target_arch = "wasm32"))]
pub fn write(conn: &Connection, dest: &Path) -> AppResult<()> {
    if dest.exists() {
        std::fs::remove_file(dest)?;
    }
    conn.execute("VACUUM INTO ?1", params![dest.to_string_lossy()])?;
    Ok(())
}

fn not_backup() -> AppError {
    invalid("That file isn't a Discover AI Kids backup.")
}

/// Opens a file read-only and checks it is a backup this version of the app can restore.
#[cfg(not(target_arch = "wasm32"))]
pub fn inspect(path: &Path) -> AppResult<BackupSummary> {
    let conn = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX)
        .map_err(|_| not_backup())?;
    let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    summarise(&conn, name)
}

/// Checks an opened file is a backup this version of the app can restore, and says what's in it.
pub fn summarise(conn: &Connection, file_name: String) -> AppResult<BackupSummary> {
    let check: String = conn.query_row("PRAGMA quick_check", [], |r| r.get(0)).map_err(|_| not_backup())?;
    if check != "ok" {
        return Err(invalid("That backup file is damaged, so it can't be restored."));
    }
    let version: i64 = conn.query_row("PRAGMA user_version", [], |r| r.get(0))?;
    if version < 1 {
        return Err(not_backup());
    }
    if version as usize > db::schema_version() {
        return Err(invalid("That backup was made by a newer version of Discover AI Kids. Update the app, then restore it."));
    }
    let has_profiles: bool = conn
        .query_row("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'profile'", [], |_| Ok(true))
        .unwrap_or(false);
    if !has_profiles {
        return Err(not_backup());
    }
    let children = conn
        .prepare("SELECT nickname FROM profile WHERE archived = 0 ORDER BY id")?
        .query_map([], |r| r.get::<_, String>(0))?
        .collect::<Result<Vec<_>, _>>()?;
    let lessons_completed: u32 =
        conn.query_row("SELECT COUNT(*) FROM lesson_progress WHERE status = 'completed'", [], |r| r.get(0))?;
    let last_activity: Option<String> = conn.query_row("SELECT MAX(last_seen_at) FROM play_session", [], |r| r.get(0))?;
    Ok(BackupSummary {
        file_name,
        children,
        lessons_completed,
        last_activity,
    })
}

/// Replaces everything in `conn` with the backup at `src`. What was there before is
/// saved to `safety_copy` first, so a mistaken restore can be undone.
#[cfg(not(target_arch = "wasm32"))]
pub fn restore(conn: &mut Connection, src: &Path, safety_copy: &Path) -> AppResult<BackupSummary> {
    let summary = inspect(src)?;
    write(conn, safety_copy)?;
    conn.restore(MAIN_DB, src, None::<fn(rusqlite::backup::Progress)>)?;
    // A backup from an older version gets the newer tables, like any database at startup.
    db::prepare(conn)?;
    Ok(summary)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("daik-test-{name}-{}", fastrand::u64(..)));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn add_child(conn: &Connection, nickname: &str) {
        conn.execute(
            "INSERT INTO profile (nickname, age_band, tier, avatar, created_at) VALUES (?1, '7-8', 1, '{}', ?2)",
            params![nickname, db::now()],
        )
        .unwrap();
    }

    fn nicknames(conn: &Connection) -> Vec<String> {
        conn.prepare("SELECT nickname FROM profile ORDER BY id")
            .unwrap()
            .query_map([], |r| r.get(0))
            .unwrap()
            .collect::<Result<_, _>>()
            .unwrap()
    }

    #[test]
    fn backup_then_restore_round_trips_and_keeps_a_safety_copy() {
        let dir = temp_dir("round-trip");
        let mut conn = db::open(&dir.join("live.db")).unwrap();
        add_child(&conn, "Maya");
        conn.execute(
            "INSERT INTO lesson_progress (profile_id, lesson_id, status, step_index, started_at, completed_at)
             VALUES (1, 't1-w01-l1', 'completed', 0, ?1, ?1)",
            params![db::now()],
        )
        .unwrap();
        let backup = dir.join(format!("backup.{EXTENSION}"));
        write(&conn, &backup).unwrap();

        // Things change after the backup...
        add_child(&conn, "Sam");
        assert_eq!(nicknames(&conn), ["Maya", "Sam"]);

        // ...and restoring brings back the backup, keeping the newer state aside.
        let safety = dir.join("before-restore.db");
        let summary = restore(&mut conn, &backup, &safety).unwrap();
        assert_eq!(summary.children, ["Maya"]);
        assert_eq!(summary.lessons_completed, 1);
        assert_eq!(nicknames(&conn), ["Maya"]);
        assert_eq!(inspect(&safety).unwrap().children, ["Maya", "Sam"]);

        // The live database still works normally afterwards.
        add_child(&conn, "Kai");
        assert_eq!(nicknames(&conn), ["Maya", "Kai"]);
        let mode: String = conn.query_row("PRAGMA journal_mode", [], |r| r.get(0)).unwrap();
        assert_eq!(mode, "wal");
        drop(conn);
        std::fs::remove_dir_all(dir).ok();
    }

    #[test]
    fn writing_over_an_existing_backup_replaces_it() {
        let dir = temp_dir("overwrite");
        let conn = db::open(&dir.join("live.db")).unwrap();
        let backup = dir.join("b.daik");
        write(&conn, &backup).unwrap();
        add_child(&conn, "Maya");
        write(&conn, &backup).unwrap();
        assert_eq!(inspect(&backup).unwrap().children, ["Maya"]);
        drop(conn);
        std::fs::remove_dir_all(dir).ok();
    }

    #[test]
    fn rejects_files_that_are_not_backups() {
        let dir = temp_dir("reject");
        let text = dir.join("notes.daik");
        std::fs::write(&text, "not a database").unwrap();
        assert!(inspect(&text).is_err());

        // A SQLite file from some other program.
        let other = dir.join("other.daik");
        Connection::open(&other).unwrap().execute_batch("CREATE TABLE t (x); PRAGMA user_version = 1;").unwrap();
        assert!(inspect(&other).is_err());

        // A backup from a newer app version.
        let newer = dir.join("newer.daik");
        let conn = db::open(&newer).unwrap();
        conn.pragma_update(None, "user_version", (db::schema_version() + 1) as i64).unwrap();
        drop(conn);
        let err = inspect(&newer).unwrap_err().to_string();
        assert!(err.contains("newer version"), "{err}");

        // Nothing was restored from any of them.
        let mut live = db::open(&dir.join("live.db")).unwrap();
        add_child(&live, "Maya");
        assert!(restore(&mut live, &text, &dir.join("safety.db")).is_err());
        assert_eq!(nicknames(&live), ["Maya"]);
        drop(live);
        std::fs::remove_dir_all(dir).ok();
    }
}
