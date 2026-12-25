//! Memory Boost: three quick questions from finished modules.

use serde::Serialize;
use ts_rs::TS;

use crate::db;
use crate::engine::grading::{self, QuestionView};
use crate::engine::quiz::QuizSession;
use crate::engine::review;
use crate::engine::rewards::{Rewards, Tally};
use crate::engine::xp;
use crate::error::{AppError, AppResult, invalid};
use crate::profiles;
use crate::state::{AppState, State};

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ReviewStatus {
    /// Questions due today (a Memory Boost shows up to three of them).
    pub due: u32,
}

/// Where a review question comes from, so the card can show its World or Lab.
#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ReviewQuestion {
    pub question: QuestionView,
    pub module_title: String,
    pub module_number: u32,
    pub module_icon: String,
    pub module_color: String,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ReviewStart {
    pub attempt_id: String,
    pub tier: u8,
    pub questions: Vec<ReviewQuestion>,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ReviewResult {
    pub remembered: u32,
    pub total: u32,
    pub rewards: Rewards,
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn review_status(state: State<'_, AppState>, profile_id: i64) -> AppResult<ReviewStatus> {
    Ok(ReviewStatus { due: review::due_count(&state.db(), profile_id, &db::today())? })
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn start_review(state: State<'_, AppState>, profile_id: i64) -> AppResult<ReviewStart> {
    let content = &state.content;
    let (profile, ids) = {
        let conn = state.db();
        let profile = profiles::get(&conn, profile_id)?;
        let ids = review::due(&conn, profile_id, &db::today(), review::SESSION_SIZE)?;
        (profile, ids)
    };
    // Questions removed from the content since they were scheduled are skipped.
    let ids: Vec<String> = ids.into_iter().filter(|id| content.question(id).is_ok()).collect();
    if ids.is_empty() {
        return Err(invalid("nothing to review today"));
    }

    let mut rng = fastrand::Rng::new();
    let mut questions = Vec::with_capacity(ids.len());
    for id in &ids {
        let q = content.question(id)?;
        let m = content.module(&q.module_id)?;
        questions.push(ReviewQuestion {
            question: grading::view(q, &mut rng),
            module_title: m.title.clone(),
            module_number: m.number,
            module_icon: m.icon.clone(),
            module_color: m.color.clone(),
        });
    }
    let attempt_id = format!("{:016x}", rng.u64(..));
    let mut sessions = state.quizzes();
    sessions.retain(|_, s| s.profile_id != profile_id);
    sessions.insert(attempt_id.clone(), QuizSession::review(profile_id, profile.tier, ids));
    Ok(ReviewStart { attempt_id, tier: profile.tier, questions })
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn finish_review(state: State<'_, AppState>, attempt_id: String) -> AppResult<ReviewResult> {
    let session = {
        let mut sessions = state.quizzes();
        let s = sessions.get(&attempt_id).ok_or_else(|| AppError::NotFound("Memory Boost".into()))?;
        if !s.is_review() {
            return Err(invalid("not a Memory Boost"));
        }
        if !s.is_finished() {
            return Err(invalid("answer every question first"));
        }
        sessions.remove(&attempt_id).expect("checked above")
    };
    let today = db::today();
    let mut conn = state.db();
    let tx = conn.transaction()?;
    let profile = profiles::get(&tx, session.profile_id)?;
    let per_question = xp::table(profile.tier).review;
    let mut tally = Tally::start(&tx, profile.id, profile.tier)?;
    let results = session.first_try_results();
    for (qid, remembered) in &results {
        review::record(&tx, profile.id, qid, *remembered, &today)?;
        // Every question reviewed earns a little, once per question per day.
        tally.award(&tx, "review", &format!("review:{qid}:{today}"), per_question)?;
    }
    let rewards = tally.finish(&tx, &state.content)?;
    tx.commit()?;
    Ok(ReviewResult {
        remembered: results.iter().filter(|(_, ok)| *ok).count() as u32,
        total: results.len() as u32,
        rewards,
    })
}

/// Debug builds only (used by automated UI checks): pretends `days` have passed.
#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn dev_skip_days(state: State<'_, AppState>, profile_id: i64, days: i64) -> AppResult<()> {
    if !cfg!(debug_assertions) {
        return Err(invalid("not available"));
    }
    review::shift_days(&state.db(), profile_id, days)
}
