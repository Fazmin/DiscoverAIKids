use std::collections::HashMap;
#[cfg(not(target_arch = "wasm32"))]
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};
use std::time::Duration;
#[cfg(not(target_arch = "wasm32"))]
use std::time::Instant;

use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::content::Content;
use crate::db;
use crate::engine::quiz::QuizSession;
use crate::error::{AppError, AppResult};

/// What commands receive. In the app Tauri passes it in; the web edition (web.rs) has no
/// Tauri, so there it is a plain reference with the same shape.
#[cfg(not(target_arch = "wasm32"))]
pub use tauri::State;
#[cfg(target_arch = "wasm32")]
pub struct State<'a, T>(pub &'a T);
#[cfg(target_arch = "wasm32")]
impl<T> std::ops::Deref for State<'_, T> {
    type Target = T;
    fn deref(&self) -> &T {
        self.0
    }
}
/// Browsers have no `std` clock; `web-time` reads theirs.
#[cfg(target_arch = "wasm32")]
use web_time::Instant;

/// How long the grown-ups area stays unlocked after the PIN is entered.
const GROWNUP_UNLOCK: Duration = Duration::from_secs(15 * 60);

pub struct AppState {
    db: Mutex<Connection>,
    pub content: Content,
    quizzes: Mutex<HashMap<String, QuizSession>>,
    grownup_until: Mutex<Option<Instant>>,
    /// Where the database lives (safety copies made by a restore go here too).
    #[cfg(not(target_arch = "wasm32"))]
    data_dir: PathBuf,
    /// A backup a grown-up has picked and been shown, waiting to be confirmed.
    #[cfg(not(target_arch = "wasm32"))]
    pending_restore: Mutex<Option<PathBuf>>,
}

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

impl AppState {
    pub fn new(conn: Connection, content: Content, #[cfg(not(target_arch = "wasm32"))] data_dir: PathBuf) -> Self {
        Self {
            db: Mutex::new(conn),
            content,
            quizzes: Mutex::new(HashMap::new()),
            grownup_until: Mutex::new(None),
            #[cfg(not(target_arch = "wasm32"))]
            data_dir,
            #[cfg(not(target_arch = "wasm32"))]
            pending_restore: Mutex::new(None),
        }
    }

    #[cfg(not(target_arch = "wasm32"))]
    pub fn data_dir(&self) -> &Path {
        &self.data_dir
    }

    #[cfg(not(target_arch = "wasm32"))]
    pub fn pending_restore(&self) -> MutexGuard<'_, Option<PathBuf>> {
        lock(&self.pending_restore)
    }

    pub fn db(&self) -> MutexGuard<'_, Connection> {
        lock(&self.db)
    }

    pub fn quizzes(&self) -> MutexGuard<'_, HashMap<String, QuizSession>> {
        lock(&self.quizzes)
    }

    pub fn unlock_grownups(&self) {
        *lock(&self.grownup_until) = Some(Instant::now() + GROWNUP_UNLOCK);
    }

    pub fn lock_grownups(&self) {
        *lock(&self.grownup_until) = None;
    }

    pub fn grownups_unlocked(&self) -> bool {
        lock(&self.grownup_until).is_some_and(|until| Instant::now() < until)
    }

    pub fn require_grownup(&self) -> AppResult<()> {
        if self.grownups_unlocked() { Ok(()) } else { Err(AppError::Locked) }
    }
}

/// Device-wide settings that only a grown-up can change.
#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", default)]
#[ts(export)]
pub struct AppSettings {
    pub camera_allowed: bool,
    pub mic_allowed: bool,
    /// Minutes of activity before a gentle break reminder; 0 turns it off.
    pub break_minutes: u32,
    /// Opens every module, for grown-ups and teachers previewing content.
    pub unlock_all: bool,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self { camera_allowed: false, mic_allowed: false, break_minutes: 25, unlock_all: false }
    }
}

const SETTINGS_KEY: &str = "app_settings";

pub fn load_settings(conn: &Connection) -> AppResult<AppSettings> {
    Ok(db::get_setting(conn, SETTINGS_KEY)?.and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default())
}

pub fn save_settings(conn: &Connection, settings: &AppSettings) -> AppResult<()> {
    db::set_setting(conn, SETTINGS_KEY, &serde_json::to_string(settings)?)
}
