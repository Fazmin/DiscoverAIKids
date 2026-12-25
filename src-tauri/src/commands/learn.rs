//! Maps, modules, lessons and everything that happens inside a lesson.

use rusqlite::params;
use serde::Serialize;
use ts_rs::TS;

use crate::content::{Lesson, Module, ModuleKind, Step, Word};
use crate::db;
use crate::engine::badges::{self, BadgeView};
use crate::engine::grading::{self, Answer, CheckResult, Outcome, QuestionView};
use crate::engine::progress::{self, LessonStatus, ModuleStatus, Snapshot};
use crate::engine::ranks::{self, XpSummary};
use crate::engine::rewards::{Rewards, Tally};
use crate::engine::xp;
use crate::error::{AppResult, invalid};
use crate::profiles;
use crate::state::{AppState, State, load_settings};

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct BadgeMini {
    pub id: String,
    pub name: String,
    pub icon: String,
    pub color: String,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ModuleCard {
    pub id: String,
    pub number: u32,
    pub kind: ModuleKind,
    pub title: String,
    pub subtitle: String,
    pub icon: String,
    pub color: String,
    pub status: ModuleStatus,
    pub lessons_done: u32,
    pub lessons_total: u32,
    pub quiz_best_stars: u8,
    pub badge: BadgeMini,
    pub badge_earned: bool,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ContinueRef {
    pub lesson_id: String,
    pub lesson_title: String,
    pub lesson_number: u32,
    pub lesson_count: u32,
    pub module_id: String,
    pub module_title: String,
    pub module_number: u32,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct TierMap {
    pub tier: u8,
    pub modules: Vec<ModuleCard>,
    pub current_module_id: Option<String>,
    pub xp: XpSummary,
    pub continue_lesson: Option<ContinueRef>,
    pub badges_earned: u32,
    pub latest_badge: Option<BadgeView>,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LessonCard {
    pub id: String,
    pub number: u32,
    pub title: String,
    pub minutes: u32,
    pub status: LessonStatus,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct QuizCard {
    pub id: String,
    pub question_count: u32,
    pub best_stars: u8,
    pub passed: bool,
    pub attempts: u32,
    pub unlocked: bool,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ModuleDetail {
    pub module: Module,
    pub status: ModuleStatus,
    pub lessons: Vec<LessonCard>,
    pub quiz: Option<QuizCard>,
    pub badge: BadgeView,
    pub next_module_id: Option<String>,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LessonView {
    pub lesson: Lesson,
    pub tier: u8,
    pub module_title: String,
    pub module_number: u32,
    pub module_icon: String,
    pub module_color: String,
    pub lesson_count: u32,
    pub resume_step: u32,
    pub next_lesson_id: Option<String>,
    pub quiz_id: Option<String>,
    /// Views of the questions used by this lesson's checkpoints.
    pub questions: Vec<QuestionView>,
    /// Every word this age group has met up to the end of this lesson, to explain them in the text.
    pub glossary: Vec<Word>,
}

fn mini(state: &AppState, m: &Module) -> BadgeMini {
    match state.content.badge(&m.badge_id) {
        Some(b) => BadgeMini { id: b.id.clone(), name: b.name.clone(), icon: b.icon.clone(), color: b.color.clone() },
        None => BadgeMini { id: m.badge_id.clone(), name: m.title.clone(), icon: m.icon.clone(), color: m.color.clone() },
    }
}

fn snapshot_for(conn: &rusqlite::Connection, profile_id: i64) -> AppResult<Snapshot> {
    let unlock_all = load_settings(conn)?.unlock_all;
    progress::snapshot(conn, profile_id, unlock_all)
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn get_tier_map(state: State<'_, AppState>, profile_id: i64) -> AppResult<TierMap> {
    let content = &state.content;
    let conn = state.db();
    let profile = profiles::get(&conn, profile_id)?;
    let snap = snapshot_for(&conn, profile_id)?;
    let earned = badges::earned(&conn, profile_id)?;
    let modules = content.modules_for(profile.tier);

    let cards: Vec<ModuleCard> = modules
        .iter()
        .map(|m| ModuleCard {
            id: m.id.clone(),
            number: m.number,
            kind: m.kind,
            title: m.title.clone(),
            subtitle: m.subtitle.clone(),
            icon: m.icon.clone(),
            color: m.color.clone(),
            status: snap.module_status(content, m),
            lessons_done: snap.lessons_done(m) as u32,
            lessons_total: m.lesson_ids.len() as u32,
            quiz_best_stars: snap.quiz(m).stars,
            badge: mini(&state, m),
            badge_earned: earned.contains_key(&m.badge_id),
        })
        .collect();

    let current = cards
        .iter()
        .find(|c| c.status == ModuleStatus::InProgress)
        .or_else(|| cards.iter().find(|c| c.status == ModuleStatus::Available))
        .map(|c| c.id.clone());

    let continue_lesson = current.as_ref().and_then(|id| {
        let m = content.module(id).ok()?;
        let statuses = snap.lesson_statuses(content, m);
        let idx = statuses.iter().position(|s| matches!(s, LessonStatus::Started | LessonStatus::Available))?;
        let lesson = content.lesson(&m.lesson_ids[idx]).ok()?;
        Some(ContinueRef {
            lesson_id: lesson.id.clone(),
            lesson_title: lesson.title.clone(),
            lesson_number: lesson.number,
            lesson_count: m.lesson_ids.len() as u32,
            module_id: m.id.clone(),
            module_title: m.title.clone(),
            module_number: m.number,
        })
    });

    let latest_badge = earned
        .iter()
        .max_by(|a, b| a.1.cmp(b.1))
        .and_then(|(id, at)| content.badge(id).map(|b| badges::view(b, Some(at.clone()))));
    let total = xp::total(&conn, profile_id)?;

    Ok(TierMap {
        tier: profile.tier,
        modules: cards,
        current_module_id: current,
        xp: ranks::summary(content, profile.tier, total),
        continue_lesson,
        badges_earned: badges::for_tier(content, profile.tier).iter().filter(|b| earned.contains_key(&b.id)).count() as u32,
        latest_badge,
    })
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn get_module(state: State<'_, AppState>, profile_id: i64, module_id: String) -> AppResult<ModuleDetail> {
    let content = &state.content;
    let conn = state.db();
    profiles::get(&conn, profile_id)?;
    let m = content.module(&module_id)?;
    let snap = snapshot_for(&conn, profile_id)?;
    let earned = badges::earned(&conn, profile_id)?;

    let statuses = snap.lesson_statuses(content, m);
    let lessons = m
        .lesson_ids
        .iter()
        .zip(statuses)
        .map(|(id, status)| {
            let l = content.lesson(id)?;
            Ok(LessonCard { id: l.id.clone(), number: l.number, title: l.title.clone(), minutes: l.minutes, status })
        })
        .collect::<AppResult<Vec<_>>>()?;

    let quiz = match &m.quiz_id {
        Some(id) => {
            let q = content.quiz(id)?;
            let best = snap.quiz(m);
            Some(QuizCard {
                id: q.id.clone(),
                question_count: q.show as u32,
                best_stars: best.stars,
                passed: best.passed,
                attempts: best.attempts,
                unlocked: snap.all_lessons_done(m) || snap.unlock_all,
            })
        }
        None => None,
    };

    let badge = content
        .badge(&m.badge_id)
        .map(|b| badges::view(b, earned.get(&b.id).cloned()))
        .ok_or_else(|| invalid("module badge missing"))?;

    let tier_modules = content.modules_for(m.tier);
    let next_module_id = tier_modules
        .iter()
        .filter(|n| n.number > m.number && n.has_content)
        .find(|n| !matches!(snap.module_status(content, n), ModuleStatus::Locked))
        .map(|n| n.id.clone());

    Ok(ModuleDetail { module: m.clone(), status: snap.module_status(content, m), lessons, quiz, badge, next_module_id })
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn get_lesson(state: State<'_, AppState>, profile_id: i64, lesson_id: String) -> AppResult<LessonView> {
    let content = &state.content;
    let conn = state.db();
    profiles::get(&conn, profile_id)?;
    let lesson = content.lesson(&lesson_id)?;
    let m = content.module(&lesson.module_id)?;
    let snap = snapshot_for(&conn, profile_id)?;

    let last_step = lesson.steps.len().saturating_sub(1) as u32;
    let resume_step = snap.started.get(&lesson.id).copied().unwrap_or(0).min(last_step);
    let position = m.lesson_ids.iter().position(|id| *id == lesson.id).unwrap_or(0);
    let next_lesson_id = m.lesson_ids.get(position + 1).cloned();

    let mut rng = fastrand::Rng::new();
    let questions = lesson
        .steps
        .iter()
        .filter_map(|s| match s {
            Step::Checkpoint { question_id } => Some(question_id),
            _ => None,
        })
        .map(|id| content.question(id).map(|q| grading::view(q, &mut rng)))
        .collect::<AppResult<Vec<_>>>()?;

    let mut glossary = Vec::new();
    'modules: for module in content.modules_for(m.tier) {
        for l in module.lesson_ids.iter().filter_map(|id| content.lesson(id).ok()) {
            glossary.extend(l.words.iter().cloned());
            if l.id == lesson.id {
                break 'modules;
            }
        }
    }

    Ok(LessonView {
        lesson: lesson.clone(),
        tier: m.tier,
        module_title: m.title.clone(),
        module_number: m.number,
        module_icon: m.icon.clone(),
        module_color: m.color.clone(),
        lesson_count: m.lesson_ids.len() as u32,
        resume_step,
        next_lesson_id,
        quiz_id: m.quiz_id.clone(),
        questions,
        glossary,
    })
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn start_lesson(state: State<'_, AppState>, profile_id: i64, lesson_id: String) -> AppResult<()> {
    state.content.lesson(&lesson_id)?;
    let conn = state.db();
    profiles::get(&conn, profile_id)?;
    conn.execute(
        "INSERT OR IGNORE INTO lesson_progress (profile_id, lesson_id, status, step_index, started_at)
         VALUES (?1, ?2, 'started', 0, ?3)",
        params![profile_id, lesson_id, db::now()],
    )?;
    Ok(())
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn save_step(state: State<'_, AppState>, profile_id: i64, lesson_id: String, step_index: u32) -> AppResult<()> {
    let lesson = state.content.lesson(&lesson_id)?;
    let step = step_index.min(lesson.steps.len().saturating_sub(1) as u32);
    state.db().execute(
        "UPDATE lesson_progress SET step_index = ?3 WHERE profile_id = ?1 AND lesson_id = ?2 AND status = 'started'",
        params![profile_id, lesson_id, step],
    )?;
    Ok(())
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn complete_lesson(state: State<'_, AppState>, profile_id: i64, lesson_id: String) -> AppResult<Rewards> {
    let content = &state.content;
    let lesson = content.lesson(&lesson_id)?;
    let mut conn = state.db();
    let tx = conn.transaction()?;
    let profile = profiles::get(&tx, profile_id)?;
    let first_time: bool = tx.query_row(
        "SELECT NOT EXISTS (SELECT 1 FROM lesson_progress WHERE profile_id = ?1 AND lesson_id = ?2 AND status = 'completed')",
        params![profile_id, lesson.id],
        |r| r.get(0),
    )?;
    let now = db::now();
    tx.execute(
        "INSERT INTO lesson_progress (profile_id, lesson_id, status, step_index, started_at, completed_at)
         VALUES (?1, ?2, 'completed', 0, ?3, ?3)
         ON CONFLICT (profile_id, lesson_id) DO UPDATE SET
           status = 'completed', step_index = 0,
           completed_at = COALESCE(lesson_progress.completed_at, excluded.completed_at)",
        params![profile_id, lesson.id, now],
    )?;
    let mut tally = Tally::start(&tx, profile_id, profile.tier)?;
    tally.award(&tx, "lesson", &format!("lesson:{}", lesson.id), xp::table(profile.tier).lesson)?;
    let mut rewards = tally.finish(&tx, content)?;
    if first_time {
        rewards.new_words = lesson.words.clone();
    }
    tx.commit()?;
    Ok(rewards)
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn record_activity(
    state: State<'_, AppState>,
    profile_id: i64,
    lesson_id: String,
    step_index: u32,
    activity_id: String,
    metrics: serde_json::Value,
) -> AppResult<Rewards> {
    let content = &state.content;
    let lesson = content.lesson(&lesson_id)?;
    let is_activity = matches!(
        lesson.steps.get(step_index as usize),
        Some(Step::Activity { component, .. }) if *component == activity_id
    );
    if !is_activity {
        return Err(invalid("that step is not this activity"));
    }
    let numeric = metrics.as_object().is_some_and(|m| m.values().all(|v| v.is_number()));
    if !numeric {
        return Err(invalid("activity metrics must be an object of numbers"));
    }
    let mut conn = state.db();
    let tx = conn.transaction()?;
    let profile = profiles::get(&tx, profile_id)?;
    tx.execute(
        "INSERT INTO activity_result (profile_id, activity_id, lesson_id, metrics, created_at) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![profile_id, activity_id, lesson_id, metrics.to_string(), db::now()],
    )?;
    let mut tally = Tally::start(&tx, profile_id, profile.tier)?;
    tally.award(&tx, "activity", &format!("activity:{lesson_id}:{step_index}"), xp::table(profile.tier).activity)?;
    let rewards = tally.finish(&tx, content)?;
    tx.commit()?;
    Ok(rewards)
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn record_curiosity(state: State<'_, AppState>, profile_id: i64, card_id: String) -> AppResult<Rewards> {
    let content = &state.content;
    let known = content
        .bundle
        .lessons
        .iter()
        .flat_map(|l| &l.steps)
        .any(|s| matches!(s, Step::DidYouKnow { id, .. } if *id == card_id));
    if !known {
        return Err(invalid("unknown card"));
    }
    let mut conn = state.db();
    let tx = conn.transaction()?;
    let profile = profiles::get(&tx, profile_id)?;
    let mut tally = Tally::start(&tx, profile_id, profile.tier)?;
    tally.award(&tx, "curiosity", &format!("curiosity:{card_id}"), xp::table(profile.tier).curiosity)?;
    let rewards = tally.finish(&tx, content)?;
    tx.commit()?;
    Ok(rewards)
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn check_checkpoint(
    state: State<'_, AppState>,
    profile_id: i64,
    question_id: String,
    answer: Answer,
    attempt: u32,
) -> AppResult<CheckResult> {
    let content = &state.content;
    let q = content.question(&question_id)?;
    let mut result = grading::check(q, &answer, attempt.max(1));
    if result.outcome == Outcome::Correct {
        let mut conn = state.db();
        let tx = conn.transaction()?;
        let profile = profiles::get(&tx, profile_id)?;
        let mut tally = Tally::start(&tx, profile_id, profile.tier)?;
        tally.award(&tx, "checkpoint", &format!("checkpoint:{question_id}"), xp::table(profile.tier).checkpoint)?;
        result.rewards = Some(tally.finish(&tx, content)?);
        tx.commit()?;
    }
    Ok(result)
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn save_reflection(state: State<'_, AppState>, profile_id: i64, lesson_id: String, text: String) -> AppResult<()> {
    state.content.lesson(&lesson_id)?;
    let text: String = text.trim().chars().take(2000).collect();
    let mut conn = state.db();
    let tx = conn.transaction()?;
    profiles::get(&tx, profile_id)?;
    tx.execute(
        "DELETE FROM creation WHERE profile_id = ?1 AND kind = 'reflection' AND title = ?2",
        params![profile_id, lesson_id],
    )?;
    if !text.is_empty() {
        let now = db::now();
        tx.execute(
            "INSERT INTO creation (profile_id, kind, title, data, created_at, updated_at)
             VALUES (?1, 'reflection', ?2, ?3, ?4, ?4)",
            params![profile_id, lesson_id, text, now],
        )?;
    }
    tx.commit()?;
    Ok(())
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn get_reflection(state: State<'_, AppState>, profile_id: i64, lesson_id: String) -> AppResult<Option<String>> {
    use rusqlite::OptionalExtension;
    Ok(state
        .db()
        .query_row(
            "SELECT data FROM creation WHERE profile_id = ?1 AND kind = 'reflection' AND title = ?2",
            params![profile_id, lesson_id],
            |r| r.get(0),
        )
        .optional()?)
}

/// Adds active time to today's session (for break reminders and grown-up reports).
#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn session_heartbeat(state: State<'_, AppState>, profile_id: i64, seconds: u32) -> AppResult<()> {
    let seconds = seconds.min(120);
    state.db().execute(
        "INSERT INTO play_session (profile_id, day, active_seconds, last_seen_at) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (profile_id, day) DO UPDATE SET
           active_seconds = active_seconds + excluded.active_seconds, last_seen_at = excluded.last_seen_at",
        params![profile_id, db::today(), seconds, db::now()],
    )?;
    Ok(())
}
