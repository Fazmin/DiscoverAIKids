//! The grown-ups area: a PIN-gated dashboard and device settings.
//!
//! The PIN is a speed bump for curious kids, not real security: it is hashed
//! with Argon2, and it unlocks this area for 15 minutes.

use argon2::password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString, rand_core::OsRng};
use argon2::Argon2;
use rusqlite::{OptionalExtension, params};
use serde::Serialize;
use tauri::State;
use ts_rs::TS;

use crate::db;
use crate::engine::{badges, progress, ranks, xp};
use crate::error::{AppResult, invalid};
use crate::profiles::{self, Profile};
use crate::state::{AppSettings, AppState, load_settings, save_settings};

const PIN_KEY: &str = "grownup_pin";

fn check_pin_format(pin: &str) -> AppResult<()> {
    if (4..=6).contains(&pin.len()) && pin.chars().all(|c| c.is_ascii_digit()) {
        Ok(())
    } else {
        Err(invalid("The PIN must be 4 to 6 digits."))
    }
}

fn hash_pin(pin: &str) -> AppResult<String> {
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(pin.as_bytes(), &salt)
        .map(|h| h.to_string())
        .map_err(|e| invalid(format!("could not secure the PIN: {e}")))
}

fn pin_matches(stored: &str, pin: &str) -> bool {
    PasswordHash::new(stored).is_ok_and(|hash| Argon2::default().verify_password(pin.as_bytes(), &hash).is_ok())
}

#[tauri::command]
pub fn has_pin(state: State<'_, AppState>) -> AppResult<bool> {
    Ok(db::get_setting(&state.db(), PIN_KEY)?.is_some())
}

/// Sets the PIN. Changing an existing PIN needs the area to be unlocked.
#[tauri::command]
pub async fn set_pin(state: State<'_, AppState>, pin: String) -> AppResult<()> {
    check_pin_format(&pin)?;
    let exists = db::get_setting(&state.db(), PIN_KEY)?.is_some();
    if exists {
        state.require_grownup()?;
    }
    let hashed = hash_pin(&pin)?;
    db::set_setting(&state.db(), PIN_KEY, &hashed)?;
    state.unlock_grownups();
    Ok(())
}

#[tauri::command]
pub async fn verify_pin(state: State<'_, AppState>, pin: String) -> AppResult<bool> {
    let stored = db::get_setting(&state.db(), PIN_KEY)?;
    let ok = stored.is_some_and(|s| pin_matches(&s, &pin));
    if ok {
        state.unlock_grownups();
    }
    Ok(ok)
}

#[tauri::command]
pub fn grownups_unlocked(state: State<'_, AppState>) -> bool {
    state.grownups_unlocked()
}

#[tauri::command]
pub fn lock_grownups(state: State<'_, AppState>) {
    state.lock_grownups();
}

#[tauri::command]
pub fn get_app_settings(state: State<'_, AppState>) -> AppResult<AppSettings> {
    load_settings(&state.db())
}

#[tauri::command]
pub fn set_app_settings(state: State<'_, AppState>, settings: AppSettings) -> AppResult<AppSettings> {
    state.require_grownup()?;
    if settings.break_minutes > 120 {
        return Err(invalid("break reminder must be 120 minutes or less"));
    }
    let conn = state.db();
    save_settings(&conn, &settings)?;
    load_settings(&conn)
}

#[tauri::command]
pub fn set_profile_tier(state: State<'_, AppState>, profile_id: i64, tier: u8) -> AppResult<Profile> {
    state.require_grownup()?;
    profiles::set_tier(&state.db(), profile_id, tier)
}

#[tauri::command]
pub fn archive_profile(state: State<'_, AppState>, profile_id: i64) -> AppResult<()> {
    state.require_grownup()?;
    profiles::archive(&state.db(), profile_id)
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct QuizReport {
    pub module_title: String,
    pub module_number: u32,
    pub best_stars: u8,
    pub passed: bool,
    pub attempts: u32,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ChildReport {
    pub profile: Profile,
    pub total_xp: i64,
    pub rank_name: String,
    pub lessons_completed: u32,
    pub lessons_available: u32,
    pub quizzes: Vec<QuizReport>,
    pub badges_earned: u32,
    pub minutes_last_7_days: u32,
    pub last_active: Option<String>,
}

#[tauri::command]
pub fn get_report(state: State<'_, AppState>) -> AppResult<Vec<ChildReport>> {
    state.require_grownup()?;
    let content = &state.content;
    let conn = state.db();
    let mut reports = Vec::new();
    for profile in profiles::list(&conn)? {
        let snap = progress::snapshot(&conn, profile.id, false)?;
        let modules = content.modules_for(profile.tier);
        let quizzes = modules
            .iter()
            .filter(|m| m.has_content)
            .map(|m| {
                let best = snap.quiz(m);
                QuizReport {
                    module_title: m.title.clone(),
                    module_number: m.number,
                    best_stars: best.stars,
                    passed: best.passed,
                    attempts: best.attempts,
                }
            })
            .collect();
        let lessons_completed = modules.iter().map(|m| snap.lessons_done(m) as u32).sum();
        let total = xp::total(&conn, profile.id)?;
        let earned = badges::earned(&conn, profile.id)?;
        let seconds: i64 = conn.query_row(
            "SELECT COALESCE(SUM(active_seconds), 0) FROM play_session
             WHERE profile_id = ?1 AND day >= date('now', 'localtime', '-6 days')",
            params![profile.id],
            |r| r.get(0),
        )?;
        let last_active: Option<String> = conn
            .query_row("SELECT MAX(last_seen_at) FROM play_session WHERE profile_id = ?1", params![profile.id], |r| r.get(0))
            .optional()?
            .flatten();
        reports.push(ChildReport {
            rank_name: ranks::summary(content, profile.tier, total).rank.name,
            total_xp: total,
            lessons_completed,
            lessons_available: content.lesson_count(profile.tier) as u32,
            quizzes,
            badges_earned: earned.len() as u32,
            minutes_last_7_days: (seconds / 60) as u32,
            last_active,
            profile,
        });
    }
    Ok(reports)
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AppInfo {
    pub app_version: String,
    pub content_version: String,
}

#[tauri::command]
pub fn get_app_info(state: State<'_, AppState>) -> AppInfo {
    AppInfo { app_version: env!("CARGO_PKG_VERSION").into(), content_version: state.content.version().into() }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pin_hashing_round_trips() {
        let hashed = hash_pin("2468").unwrap();
        assert!(hashed.starts_with("$argon2"));
        assert!(pin_matches(&hashed, "2468"));
        assert!(!pin_matches(&hashed, "1357"));
        assert!(check_pin_format("12a4").is_err());
        assert!(check_pin_format("123").is_err());
        assert!(check_pin_format("123456").is_ok());
    }
}
