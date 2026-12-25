//! The web edition: the same core as the app, as a WebAssembly module.
//!
//! The page (`src/lib/api/web.ts`) calls `invoke` with a command's name and its arguments as
//! JSON, exactly as it would call Tauri. The database lives in memory; after a command that
//! changed something the page asks for its bytes (`export`) and saves them in the browser.

use rusqlite::{Connection, MAIN_DB};
use serde::Serialize;
use serde::de::DeserializeOwned;
use serde_json::Value;
use wasm_bindgen::prelude::*;

use crate::commands::{badges, cosmetics, graduation, grownups, learn, profiles, project, quiz, review, words};
use crate::content::Content;
use crate::error::{AppError, AppResult, invalid};
use crate::state::{AppState, State};
use crate::{backup, db};

/// Errors reach the page as plain strings, like Tauri's.
fn text(e: AppError) -> JsValue {
    JsValue::from_str(&e.to_string())
}

/// Opens a saved database (or a backup file) in memory.
fn open_bytes(bytes: &[u8]) -> AppResult<Connection> {
    if !bytes.starts_with(b"SQLite format 3\0") || bytes.len() < 512 {
        return Err(invalid("That file isn't a Discover AI Kids backup."));
    }
    let mut copy = bytes.to_vec();
    // A file last used with a write-ahead log can't be opened in memory until its header
    // says otherwise (sqlite.org/c3ref/deserialize.html).
    copy[18] = 1;
    copy[19] = 1;
    let mut conn = Connection::open_in_memory()?;
    conn.deserialize_read_exact(MAIN_DB, copy.as_slice(), copy.len(), false)?;
    Ok(conn)
}

fn open(saved: Option<&[u8]>) -> AppResult<Connection> {
    let mut conn = match saved {
        Some(bytes) => open_bytes(bytes)?,
        None => Connection::open_in_memory()?,
    };
    db::prepare(&mut conn)?;
    Ok(conn)
}

/// One argument of a command. A missing one reads as null, which suits optional arguments.
fn arg<T: DeserializeOwned>(args: &Value, name: &str) -> AppResult<T> {
    Ok(serde_json::from_value(args.get(name).cloned().unwrap_or(Value::Null))?)
}

fn json<T: Serialize>(value: AppResult<T>) -> AppResult<String> {
    Ok(serde_json::to_string(&value?)?)
}

/// Commands that Tauri runs on another thread (hashing a PIN) never wait for anything, so
/// they finish the first time they are polled.
fn finish<T>(command: impl Future<Output = T>) -> T {
    let mut command = std::pin::pin!(command);
    match command.as_mut().poll(&mut std::task::Context::from_waker(std::task::Waker::noop())) {
        std::task::Poll::Ready(value) => value,
        std::task::Poll::Pending => unreachable!("commands don't wait"),
    }
}

#[wasm_bindgen]
pub struct Engine {
    state: AppState,
}

#[wasm_bindgen]
impl Engine {
    /// Starts with the database saved earlier, or a new one.
    #[wasm_bindgen(constructor)]
    pub fn new(saved: Option<Vec<u8>>) -> Result<Engine, JsValue> {
        let conn = open(saved.as_deref()).map_err(text)?;
        let content = Content::load().map_err(text)?;
        Ok(Engine { state: AppState::new(conn, content) })
    }

    /// Swaps in newer data, saved by another tab. Quizzes in progress carry on.
    pub fn load(&self, saved: &[u8]) -> Result<(), JsValue> {
        *self.state.db() = open(Some(saved)).map_err(text)?;
        Ok(())
    }

    /// The whole database, ready to save. It is also a backup file the app can restore.
    pub fn export(&self) -> Result<Vec<u8>, JsValue> {
        let mut conn = self.state.db();
        let data = conn.serialize(MAIN_DB).map_err(|e| text(e.into()))?;
        Ok(data.to_vec())
    }

    /// Goes up whenever a command changes something, so the page knows when to save.
    pub fn changes(&self) -> f64 {
        self.state.db().total_changes() as f64
    }

    /// Checks a backup file and says what's in it (JSON). Nothing changes.
    pub fn inspect(&self, file_name: String, bytes: &[u8]) -> Result<String, JsValue> {
        self.state.require_grownup().map_err(text)?;
        open_bytes(bytes)
            .and_then(|conn| json(backup::summarise(&conn, file_name)))
            .map_err(text)
    }

    /// Replaces everything with a backup file.
    pub fn restore(&self, file_name: String, bytes: &[u8]) -> Result<String, JsValue> {
        let summary = self.inspect(file_name, bytes)?;
        self.load(bytes)?;
        // Quizzes in progress belonged to the old data.
        self.state.quizzes().clear();
        Ok(summary)
    }

    /// Runs a command: its arguments and its answer are JSON.
    pub fn invoke(&self, command: &str, args: &str) -> Result<String, JsValue> {
        self.dispatch(command, args).map_err(text)
    }
}

impl Engine {
    fn dispatch(&self, command: &str, args: &str) -> AppResult<String> {
        let a: Value = serde_json::from_str(args)?;
        let s = || State(&self.state);
        let child = || arg::<i64>(&a, "profileId");
        match command {
            "list_profiles" => json(profiles::list_profiles(s())),
            "get_profile" => json(profiles::get_profile(s(), child()?)),
            "create_profile" => json(profiles::create_profile(s(), arg(&a, "input")?)),
            "update_profile" => json(profiles::update_profile(s(), child()?, arg(&a, "patch")?)),

            "get_tier_map" => json(learn::get_tier_map(s(), child()?)),
            "get_module" => json(learn::get_module(s(), child()?, arg(&a, "moduleId")?)),
            "get_lesson" => json(learn::get_lesson(s(), child()?, arg(&a, "lessonId")?)),
            "start_lesson" => json(learn::start_lesson(s(), child()?, arg(&a, "lessonId")?)),
            "save_step" => json(learn::save_step(s(), child()?, arg(&a, "lessonId")?, arg(&a, "stepIndex")?)),
            "complete_lesson" => json(learn::complete_lesson(s(), child()?, arg(&a, "lessonId")?)),
            "record_activity" => json(learn::record_activity(
                s(),
                child()?,
                arg(&a, "lessonId")?,
                arg(&a, "stepIndex")?,
                arg(&a, "activityId")?,
                arg(&a, "metrics")?,
            )),
            "record_curiosity" => json(learn::record_curiosity(s(), child()?, arg(&a, "cardId")?)),
            "check_checkpoint" => {
                json(learn::check_checkpoint(s(), child()?, arg(&a, "questionId")?, arg(&a, "answer")?, arg(&a, "attempt")?))
            }
            "save_reflection" => json(learn::save_reflection(s(), child()?, arg(&a, "lessonId")?, arg(&a, "text")?)),
            "get_reflection" => json(learn::get_reflection(s(), child()?, arg(&a, "lessonId")?)),
            "session_heartbeat" => json(learn::session_heartbeat(s(), child()?, arg(&a, "seconds")?)),

            "start_quiz" => json(quiz::start_quiz(s(), child()?, arg(&a, "quizId")?)),
            "check_answer" => json(quiz::check_answer(s(), arg(&a, "attemptId")?, arg(&a, "questionId")?, arg(&a, "answer")?)),
            "finish_quiz" => json(quiz::finish_quiz(s(), arg(&a, "attemptId")?)),

            "review_status" => json(review::review_status(s(), child()?)),
            "start_review" => json(review::start_review(s(), child()?)),
            "finish_review" => json(review::finish_review(s(), arg(&a, "attemptId")?)),
            "dev_skip_days" => json(review::dev_skip_days(s(), child()?, arg(&a, "days")?)),

            "list_badges" => json(badges::list_badges(s(), child()?)),
            "get_word_bank" => json(words::get_word_bank(s(), child()?)),
            "get_wardrobe" => json(cosmetics::get_wardrobe(s(), child()?)),
            "set_avatar_part" => json(cosmetics::set_avatar_part(s(), child()?, arg(&a, "slot")?, arg(&a, "itemId")?)),
            "get_graduation" => json(graduation::get_graduation(s(), child()?)),

            "get_project" => json(project::get_project(s(), child()?)),
            "save_project" => json(project::save_project(s(), child()?, arg(&a, "title")?, arg(&a, "data")?)),

            "has_pin" => json(grownups::has_pin(s())),
            "set_pin" => json(finish(grownups::set_pin(s(), arg(&a, "pin")?))),
            "verify_pin" => json(finish(grownups::verify_pin(s(), arg(&a, "pin")?))),
            "grownups_unlocked" => json(Ok(grownups::grownups_unlocked(s()))),
            "lock_grownups" => {
                grownups::lock_grownups(s());
                json(Ok(()))
            }
            "get_app_settings" => json(grownups::get_app_settings(s())),
            "set_app_settings" => json(grownups::set_app_settings(s(), arg(&a, "settings")?)),
            "set_profile_tier" => json(grownups::set_profile_tier(s(), child()?, arg(&a, "tier")?)),
            "archive_profile" => json(grownups::archive_profile(s(), child()?)),
            "get_report" => json(grownups::get_report(s())),
            "get_app_info" => json(Ok(grownups::get_app_info(s()))),
            "get_child_report" => json(grownups::get_child_report(s(), child()?)),
            _ => Err(AppError::NotFound(format!("command {command}"))),
        }
    }
}
