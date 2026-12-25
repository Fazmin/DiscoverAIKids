use rusqlite::params;
use serde::Serialize;
use ts_rs::TS;

use crate::db;
use crate::engine::grading::{self, Answer, CheckResult, QuestionView};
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
pub struct QuizStart {
    pub attempt_id: String,
    pub quiz_id: String,
    pub module_id: String,
    pub module_title: String,
    pub module_number: u32,
    pub module_icon: String,
    pub module_color: String,
    pub tier: u8,
    pub pass_percent: u32,
    pub questions: Vec<QuestionView>,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct QuizResult {
    pub first_try_correct: u32,
    pub total: u32,
    pub stars: u8,
    pub passed: bool,
    pub pass_percent: u32,
    pub best_stars_before: u8,
    pub rewards: Rewards,
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn start_quiz(state: State<'_, AppState>, profile_id: i64, quiz_id: String) -> AppResult<QuizStart> {
    let content = &state.content;
    let quiz = content.quiz(&quiz_id)?;
    let m = content.module(&quiz.module_id)?;
    profiles::get(&state.db(), profile_id)?;

    let mut rng = fastrand::Rng::new();
    let session = QuizSession::new(profile_id, quiz, m.tier, &mut rng);
    let questions = session
        .question_ids
        .iter()
        .map(|id| content.question(id).map(|q| grading::view(q, &mut rng)))
        .collect::<AppResult<Vec<_>>>()?;
    let attempt_id = format!("{:016x}", rng.u64(..));

    let mut sessions = state.quizzes();
    sessions.retain(|_, s| s.profile_id != profile_id); // one open quiz per child
    sessions.insert(attempt_id.clone(), session);

    Ok(QuizStart {
        attempt_id,
        quiz_id: quiz.id.clone(),
        module_id: m.id.clone(),
        module_title: m.title.clone(),
        module_number: m.number,
        module_icon: m.icon.clone(),
        module_color: m.color.clone(),
        tier: m.tier,
        pass_percent: quiz.pass_percent,
        questions,
    })
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn check_answer(
    state: State<'_, AppState>,
    attempt_id: String,
    question_id: String,
    answer: Answer,
) -> AppResult<CheckResult> {
    let question = state.content.question(&question_id)?;
    let mut sessions = state.quizzes();
    let session = sessions.get_mut(&attempt_id).ok_or_else(|| AppError::NotFound("quiz attempt".into()))?;
    session.check(question, &answer)
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn finish_quiz(state: State<'_, AppState>, attempt_id: String) -> AppResult<QuizResult> {
    let content = &state.content;
    let session = {
        let mut sessions = state.quizzes();
        let session = sessions.get(&attempt_id).ok_or_else(|| AppError::NotFound("quiz attempt".into()))?;
        if session.is_review() {
            return Err(invalid("a Memory Boost is finished with finish_review"));
        }
        if !session.is_finished() {
            return Err(invalid("answer every question first"));
        }
        sessions.remove(&attempt_id).expect("checked above")
    };
    let score = session.score();
    let mut conn = state.db();
    let tx = conn.transaction()?;
    let profile = profiles::get(&tx, session.profile_id)?;
    let best_stars_before: u8 = tx.query_row(
        "SELECT COALESCE(MAX(stars), 0) FROM quiz_attempt WHERE profile_id = ?1 AND quiz_id = ?2",
        params![profile.id, session.quiz_id],
        |r| r.get(0),
    )?;
    tx.execute(
        "INSERT INTO quiz_attempt (profile_id, quiz_id, first_try_correct, total, stars, passed, answers, finished_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            profile.id,
            session.quiz_id,
            score.first_try_correct,
            score.total,
            score.stars,
            score.passed,
            session.answers_json(),
            db::now()
        ],
    )?;
    let mut tally = Tally::start(&tx, profile.id, profile.tier)?;
    let per_star = xp::table(profile.tier).quiz_star;
    for star in 1..=score.stars {
        tally.award(&tx, "quiz_star", &format!("quiz:{}:star{star}", session.quiz_id), per_star)?;
    }
    let rewards = tally.finish(&tx, content)?;
    if score.passed {
        review::enroll(&tx, profile.id, content.quiz(&session.quiz_id)?, &db::today())?;
    }
    tx.commit()?;

    Ok(QuizResult {
        first_try_correct: score.first_try_correct,
        total: score.total,
        stars: score.stars,
        passed: score.passed,
        pass_percent: session.pass_percent,
        best_stars_before,
        rewards,
    })
}
