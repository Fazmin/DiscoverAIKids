//! The grown-ups area: a PIN-gated dashboard and device settings.
//!
//! The PIN is a speed bump for curious kids, not real security: it is hashed
//! with Argon2, and it unlocks this area for 15 minutes.

use argon2::password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString, rand_core::OsRng};
use argon2::Argon2;
use rusqlite::{Connection, OptionalExtension, params};
use serde::Serialize;
use ts_rs::TS;

use crate::db;
use crate::content::Content;
use crate::engine::progress::ModuleStatus;
use crate::engine::{badges, progress, ranks, xp};
use crate::error::{AppResult, invalid};
use crate::profiles::{self, Profile};
use crate::state::{AppSettings, AppState, State, load_settings, save_settings};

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

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn has_pin(state: State<'_, AppState>) -> AppResult<bool> {
    Ok(db::get_setting(&state.db(), PIN_KEY)?.is_some())
}

/// Sets the PIN. Changing an existing PIN needs the area to be unlocked.
#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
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

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub async fn verify_pin(state: State<'_, AppState>, pin: String) -> AppResult<bool> {
    let stored = db::get_setting(&state.db(), PIN_KEY)?;
    let ok = stored.is_some_and(|s| pin_matches(&s, &pin));
    if ok {
        state.unlock_grownups();
    }
    Ok(ok)
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn grownups_unlocked(state: State<'_, AppState>) -> bool {
    state.grownups_unlocked()
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn lock_grownups(state: State<'_, AppState>) {
    state.lock_grownups();
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn get_app_settings(state: State<'_, AppState>) -> AppResult<AppSettings> {
    load_settings(&state.db())
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn set_app_settings(state: State<'_, AppState>, settings: AppSettings) -> AppResult<AppSettings> {
    state.require_grownup()?;
    if settings.break_minutes > 120 {
        return Err(invalid("break reminder must be 120 minutes or less"));
    }
    let conn = state.db();
    save_settings(&conn, &settings)?;
    load_settings(&conn)
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn set_profile_tier(state: State<'_, AppState>, profile_id: i64, tier: u8) -> AppResult<Profile> {
    state.require_grownup()?;
    profiles::set_tier(&state.db(), profile_id, tier)
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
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

/// One child's summary: the card on the grown-ups dashboard.
fn child_summary(conn: &Connection, content: &Content, profile: Profile) -> AppResult<ChildReport> {
    let snap = progress::snapshot(conn, profile.id, false)?;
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
    let total = xp::total(conn, profile.id)?;
    let earned = badges::earned(conn, profile.id)?;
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
    Ok(ChildReport {
        rank_name: ranks::summary(content, profile.tier, total).rank.name,
        total_xp: total,
        lessons_completed,
        lessons_available: content.lesson_count(profile.tier) as u32,
        quizzes,
        badges_earned: earned.len() as u32,
        minutes_last_7_days: (seconds / 60) as u32,
        last_active,
        profile,
    })
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn get_report(state: State<'_, AppState>) -> AppResult<Vec<ChildReport>> {
    state.require_grownup()?;
    let conn = state.db();
    profiles::list(&conn)?.into_iter().map(|p| child_summary(&conn, &state.content, p)).collect()
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ModuleReport {
    pub id: String,
    pub number: u32,
    pub title: String,
    pub icon: String,
    pub color: String,
    pub status: ModuleStatus,
    pub lessons_done: u32,
    pub lessons_total: u32,
    pub quiz_stars: u8,
    pub quiz_attempts: u32,
    /// What the module teaches, written for grown-ups.
    pub summary: Option<String>,
    /// Questions to talk about together.
    pub discuss: Vec<String>,
    /// Something to try away from the screen.
    pub unplugged: Option<String>,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct DayMinutes {
    /// Local date, YYYY-MM-DD.
    pub day: String,
    pub minutes: u32,
}

/// Everything in one child's printable progress report.
#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ChildDetail {
    pub child: ChildReport,
    pub modules: Vec<ModuleReport>,
    /// The last 14 days, oldest first, including days without play.
    pub days: Vec<DayMinutes>,
    pub words_learned: u32,
    pub words_total: u32,
    /// Quiz questions the child is still getting the hang of (from Memory Boost).
    pub revisit: Vec<String>,
    /// The Innovator capstone project's title, if one was started.
    pub project_title: Option<String>,
}

const REPORT_DAYS: i64 = 14;

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn get_child_report(state: State<'_, AppState>, profile_id: i64) -> AppResult<ChildDetail> {
    state.require_grownup()?;
    let content = &state.content;
    let conn = state.db();
    child_detail(&conn, content, profile_id)
}

fn child_detail(conn: &Connection, content: &Content, profile_id: i64) -> AppResult<ChildDetail> {
    let profile = profiles::get(conn, profile_id)?;
    let tier = profile.tier;
    let snap = progress::snapshot(conn, profile_id, false)?;
    let modules = content.modules_for(tier);

    let module_reports = modules
        .iter()
        .filter(|m| m.has_content)
        .map(|m| {
            let quiz = snap.quiz(m);
            let notes = m.grownups.as_ref();
            ModuleReport {
                id: m.id.clone(),
                number: m.number,
                title: m.title.clone(),
                icon: m.icon.clone(),
                color: m.color.clone(),
                status: snap.module_status(content, m),
                lessons_done: snap.lessons_done(m) as u32,
                lessons_total: m.lesson_ids.len() as u32,
                quiz_stars: quiz.stars,
                quiz_attempts: quiz.attempts,
                summary: notes.map(|g| g.summary.clone()).or_else(|| m.summary.clone()),
                discuss: notes.map(|g| g.discuss.clone()).unwrap_or_default(),
                unplugged: notes.and_then(|g| g.unplugged.clone()),
            }
        })
        .collect();

    // Minutes per day, filling in the days without play.
    let mut played: std::collections::HashMap<String, i64> = std::collections::HashMap::new();
    let mut stmt = conn.prepare(
        "SELECT day, active_seconds FROM play_session WHERE profile_id = ?1 AND day >= date('now', 'localtime', ?2)",
    )?;
    for row in stmt.query_map(params![profile_id, format!("-{} days", REPORT_DAYS - 1)], |r| {
        Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?))
    })? {
        let (day, seconds) = row?;
        played.insert(day, seconds);
    }
    let today = chrono::Local::now().date_naive();
    let days = (0..REPORT_DAYS)
        .rev()
        .map(|back| {
            let day = (today - chrono::Duration::days(back)).format("%Y-%m-%d").to_string();
            let minutes = (played.get(&day).copied().unwrap_or(0) / 60) as u32;
            DayMinutes { day, minutes }
        })
        .collect();

    // Words collected from finished lessons (the Word Bank or glossary).
    let (mut words_learned, mut words_total) = (0u32, 0u32);
    for m in modules.iter().filter(|m| m.has_content) {
        for lesson in m.lesson_ids.iter().filter_map(|id| content.lesson(id).ok()) {
            let n = lesson.words.len() as u32;
            words_total += n;
            if snap.completed.contains(&lesson.id) {
                words_learned += n;
            }
        }
    }

    // Memory Boost questions answered wrongly more often than not, still in the first box.
    let revisit = conn
        .prepare(
            "SELECT question_id FROM review_item
             WHERE profile_id = ?1 AND box = 1 AND seen > 0 AND correct * 2 < seen
             ORDER BY seen - correct DESC, question_id LIMIT 5",
        )?
        .query_map(params![profile_id], |r| r.get::<_, String>(0))?
        .filter_map(|id| id.ok().and_then(|id| content.question(&id).ok().map(|q| q.prompt.clone())))
        .collect();

    let project_title = conn
        .query_row("SELECT title FROM creation WHERE profile_id = ?1 AND kind = 'capstone'", params![profile_id], |r| r.get(0))
        .optional()?;

    Ok(ChildDetail {
        child: child_summary(conn, content, profile)?,
        modules: module_reports,
        days,
        words_learned,
        words_total,
        revisit,
        project_title,
    })
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AppInfo {
    pub app_version: String,
    pub content_version: String,
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn get_app_info(state: State<'_, AppState>) -> AppInfo {
    AppInfo { app_version: env!("CARGO_PKG_VERSION").into(), content_version: state.content.version().into() }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn child_report_shows_progress_activity_words_and_ideas_to_revisit() {
        let content = Content::load().unwrap();
        let conn = db::open_in_memory().unwrap();
        conn.execute(
            "INSERT INTO profile (nickname, age_band, tier, avatar, created_at) VALUES ('Maya', '7-8', 1, '{\"color\":\"#5B5BD6\"}', ?1)",
            params![db::now()],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO lesson_progress (profile_id, lesson_id, status, step_index, started_at, completed_at)
             VALUES (1, 't1-w01-l1', 'completed', 0, ?1, ?1)",
            params![db::now()],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO play_session (profile_id, day, active_seconds, last_seen_at) VALUES (1, ?1, 600, ?2)",
            params![db::today(), db::now()],
        )
        .unwrap();
        // Missed twice, right once: still worth revisiting. Right every time: not.
        conn.execute("INSERT INTO review_item (profile_id, question_id, box, due_at, seen, correct) VALUES (1, 't1-w01-c1', 1, ?1, 3, 1)", params![db::now()]).unwrap();
        conn.execute("INSERT INTO review_item (profile_id, question_id, box, due_at, seen, correct) VALUES (1, 't1-w01-c2', 1, ?1, 2, 2)", params![db::now()]).unwrap();

        let r = child_detail(&conn, &content, 1).unwrap();
        assert_eq!(r.child.profile.nickname, "Maya");
        assert_eq!(r.child.lessons_completed, 1);
        assert_eq!(r.days.len(), 14);
        assert_eq!(r.days.last().unwrap().day, db::today());
        assert_eq!(r.days.last().unwrap().minutes, 10);
        assert!(r.days[..13].iter().all(|d| d.minutes == 0));
        assert_eq!(r.words_learned, 2);
        assert!(r.words_total > r.words_learned);
        assert_eq!(r.revisit, ["Who makes AI?"]);
        let w1 = &r.modules[0];
        assert_eq!((w1.number, w1.lessons_done, w1.status), (1, 1, ModuleStatus::InProgress));
        assert!(w1.summary.is_some() && !w1.discuss.is_empty());
        assert!(r.modules.iter().skip(1).all(|m| m.lessons_done == 0));
        assert_eq!(r.project_title, None);
    }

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
