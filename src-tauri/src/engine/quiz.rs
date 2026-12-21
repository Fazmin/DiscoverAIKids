//! One quiz attempt, held in memory until it is finished.

use std::collections::{HashMap, HashSet};

use crate::content::{Question, Quiz};
use crate::engine::grading::{self, Answer, CheckResult, Outcome};
use crate::error::{AppResult, invalid};

/// The `quiz_id` of a Memory Boost session.
pub const REVIEW_ID: &str = "memory-boost";

pub struct QuizSession {
    pub profile_id: i64,
    pub quiz_id: String,
    pub tier: u8,
    pub pass_percent: u32,
    pub question_ids: Vec<String>,
    attempts: HashMap<String, u32>,
    first_try: HashMap<String, bool>,
    resolved: HashSet<String>,
    log: Vec<serde_json::Value>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Score {
    pub first_try_correct: u32,
    pub total: u32,
    pub stars: u8,
    pub passed: bool,
}

/// Tier 1: ★★★ all right first try, ★★ up to two misses, ★ otherwise; finishing always passes.
/// Tier 2: ★★★ all right first try, ★★ at or above the pass mark, ★ otherwise; passing needs the mark.
pub fn score(tier: u8, pass_percent: u32, first_try_correct: u32, total: u32) -> Score {
    let misses = total.saturating_sub(first_try_correct);
    let percent = if total == 0 { 100 } else { first_try_correct * 100 / total };
    let (stars, passed) = if tier == 1 {
        (if misses == 0 { 3 } else if misses <= 2 { 2 } else { 1 }, true)
    } else {
        let passed = percent >= pass_percent;
        (if misses == 0 { 3 } else if passed { 2 } else { 1 }, passed)
    };
    Score { first_try_correct, total, stars, passed }
}

impl QuizSession {
    pub fn new(profile_id: i64, quiz: &Quiz, tier: u8, rng: &mut fastrand::Rng) -> Self {
        let mut ids = quiz.question_ids.clone();
        rng.shuffle(&mut ids);
        ids.truncate(quiz.show.max(1));
        Self {
            profile_id,
            quiz_id: quiz.id.clone(),
            tier,
            pass_percent: quiz.pass_percent,
            question_ids: ids,
            attempts: HashMap::new(),
            first_try: HashMap::new(),
            resolved: HashSet::new(),
            log: Vec::new(),
        }
    }

    /// A Memory Boost: the given questions, in order, with nothing to pass.
    pub fn review(profile_id: i64, tier: u8, question_ids: Vec<String>) -> Self {
        Self {
            profile_id,
            quiz_id: REVIEW_ID.into(),
            tier,
            pass_percent: 0,
            question_ids,
            attempts: HashMap::new(),
            first_try: HashMap::new(),
            resolved: HashSet::new(),
            log: Vec::new(),
        }
    }

    pub fn is_review(&self) -> bool {
        self.quiz_id == REVIEW_ID
    }

    /// Whether each question was answered right on the first try, in quiz order.
    pub fn first_try_results(&self) -> Vec<(String, bool)> {
        self.question_ids.iter().map(|id| (id.clone(), self.first_try.get(id).copied().unwrap_or(false))).collect()
    }

    pub fn check(&mut self, question: &Question, answer: &Answer) -> AppResult<CheckResult> {
        if !self.question_ids.contains(&question.id) {
            return Err(invalid("that question is not part of this quiz"));
        }
        if self.resolved.contains(&question.id) {
            return Err(invalid("that question is already answered"));
        }
        let attempt = self.attempts.entry(question.id.clone()).or_insert(0);
        *attempt += 1;
        let result = grading::check(question, answer, *attempt);
        if *attempt == 1 {
            self.first_try.insert(question.id.clone(), result.outcome == Outcome::Correct);
        }
        if result.outcome != Outcome::TryAgain {
            self.resolved.insert(question.id.clone());
        }
        self.log.push(serde_json::json!({ "q": question.id, "a": answer, "ok": result.outcome == Outcome::Correct }));
        Ok(result)
    }

    pub fn is_finished(&self) -> bool {
        self.resolved.len() == self.question_ids.len()
    }

    pub fn score(&self) -> Score {
        let first = self.first_try.values().filter(|ok| **ok).count() as u32;
        score(self.tier, self.pass_percent, first, self.question_ids.len() as u32)
    }

    pub fn answers_json(&self) -> String {
        serde_json::Value::Array(self.log.clone()).to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::content::Content;

    #[test]
    fn stars_follow_the_plan() {
        assert_eq!(score(1, 0, 5, 5).stars, 3);
        assert_eq!(score(1, 0, 3, 5).stars, 2);
        assert_eq!(score(1, 0, 1, 5), Score { first_try_correct: 1, total: 5, stars: 1, passed: true });
        assert_eq!(score(2, 80, 7, 7).stars, 3);
        let six = score(2, 80, 6, 7);
        assert!(six.passed && six.stars == 2, "6/7 = 85% passes");
        let five = score(2, 80, 5, 7);
        assert!(!five.passed && five.stars == 1, "5/7 = 71% does not");
    }

    #[test]
    fn a_session_resolves_after_correct_or_reveal() {
        let content = Content::load().unwrap();
        let quiz = content.bundle.quizzes.iter().find(|q| q.tier == 1).unwrap();
        let mut rng = fastrand::Rng::with_seed(1);
        let mut session = QuizSession::new(1, quiz, 1, &mut rng);
        assert_eq!(session.question_ids.len(), quiz.show);
        for id in session.question_ids.clone() {
            let q = content.question(&id).unwrap();
            let right = grading::correct_answer(q);
            assert_eq!(session.check(q, &right).unwrap().outcome, Outcome::Correct);
            assert!(session.check(q, &right).is_err(), "cannot answer twice");
        }
        assert!(session.is_finished());
        assert_eq!(session.score().stars, 3);
    }
}
