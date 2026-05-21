//! Question views (what the UI may see) and grading (what only Rust knows).
//!
//! Feedback policy for every question, in quizzes and checkpoints:
//! first wrong try → a hint and another go; second wrong try → the answer is
//! revealed with an explanation, so no child is ever stuck.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::content::{Opt, Question, QuestionBody};
use crate::engine::rewards::Rewards;

#[derive(Debug, Clone, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ViewItem {
    /// The item's authored position; the UI answers with these ids.
    pub id: usize,
    pub text: String,
    pub emoji: Option<String>,
}

#[derive(Debug, Clone, Serialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum QuestionViewBody {
    Choice { options: Vec<Opt> },
    Truefalse,
    Multi { options: Vec<Opt>, pick: usize },
    Order { items: Vec<ViewItem> },
    Sort { bins: Vec<Opt>, items: Vec<ViewItem> },
}

#[derive(Debug, Clone, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct QuestionView {
    pub id: String,
    pub prompt: String,
    pub picture: Option<String>,
    pub body: QuestionViewBody,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum Answer {
    Choice { index: usize },
    Truefalse { value: bool },
    Multi { indices: Vec<usize> },
    /// Item ids in the order the child put them.
    Order { order: Vec<usize> },
    /// `placements[item_id]` is the bin chosen for that item.
    Sort { placements: Vec<usize> },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum Outcome {
    Correct,
    TryAgain,
    Revealed,
}

#[derive(Debug, Clone, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CheckResult {
    pub outcome: Outcome,
    pub hint: Option<String>,
    pub explain: Option<String>,
    pub correct_answer: Option<Answer>,
    pub rewards: Option<Rewards>,
}

fn items(opts: impl Iterator<Item = (String, Option<String>)>, rng: &mut fastrand::Rng) -> Vec<ViewItem> {
    let mut items: Vec<ViewItem> =
        opts.enumerate().map(|(id, (text, emoji))| ViewItem { id, text, emoji }).collect();
    if items.len() > 1 {
        // Never show an ordering question already in the right order.
        loop {
            rng.shuffle(&mut items);
            if items.iter().enumerate().any(|(i, item)| item.id != i) {
                break;
            }
        }
    }
    items
}

pub fn view(q: &Question, rng: &mut fastrand::Rng) -> QuestionView {
    let body = match &q.body {
        QuestionBody::Choice { options, .. } => QuestionViewBody::Choice { options: options.clone() },
        QuestionBody::Truefalse { .. } => QuestionViewBody::Truefalse,
        QuestionBody::Multi { options, answers } => QuestionViewBody::Multi { options: options.clone(), pick: answers.len() },
        QuestionBody::Order { items: opts } => {
            QuestionViewBody::Order { items: items(opts.iter().map(|o| (o.text.clone(), o.emoji.clone())), rng) }
        }
        QuestionBody::Sort { bins, items: sort_items } => QuestionViewBody::Sort {
            bins: bins.clone(),
            items: items(sort_items.iter().map(|i| (i.text.clone(), i.emoji.clone())), rng),
        },
    };
    QuestionView { id: q.id.clone(), prompt: q.prompt.clone(), picture: q.picture.clone(), body }
}

pub fn is_correct(q: &Question, answer: &Answer) -> bool {
    match (&q.body, answer) {
        (QuestionBody::Choice { answer, .. }, Answer::Choice { index }) => answer == index,
        (QuestionBody::Truefalse { answer }, Answer::Truefalse { value }) => answer == value,
        (QuestionBody::Multi { answers, .. }, Answer::Multi { indices }) => {
            let mut want = answers.clone();
            let mut got = indices.clone();
            want.sort_unstable();
            got.sort_unstable();
            got.dedup();
            want == got
        }
        (QuestionBody::Order { items }, Answer::Order { order }) => {
            order.len() == items.len() && order.iter().enumerate().all(|(i, &id)| i == id)
        }
        (QuestionBody::Sort { items, .. }, Answer::Sort { placements }) => {
            placements.len() == items.len() && items.iter().zip(placements).all(|(item, &bin)| item.bin == bin)
        }
        _ => false,
    }
}

pub fn correct_answer(q: &Question) -> Answer {
    match &q.body {
        QuestionBody::Choice { answer, .. } => Answer::Choice { index: *answer },
        QuestionBody::Truefalse { answer } => Answer::Truefalse { value: *answer },
        QuestionBody::Multi { answers, .. } => Answer::Multi { indices: answers.clone() },
        QuestionBody::Order { items } => Answer::Order { order: (0..items.len()).collect() },
        QuestionBody::Sort { items, .. } => Answer::Sort { placements: items.iter().map(|i| i.bin).collect() },
    }
}

/// Grades one try. `attempt` counts from 1.
pub fn check(q: &Question, answer: &Answer, attempt: u32) -> CheckResult {
    if is_correct(q, answer) {
        CheckResult { outcome: Outcome::Correct, hint: None, explain: Some(q.explain.clone()), correct_answer: None, rewards: None }
    } else if attempt <= 1 {
        CheckResult { outcome: Outcome::TryAgain, hint: Some(q.hint.clone()), explain: None, correct_answer: None, rewards: None }
    } else {
        CheckResult {
            outcome: Outcome::Revealed,
            hint: None,
            explain: Some(q.explain.clone()),
            correct_answer: Some(correct_answer(q)),
            rewards: None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::content::SortItem;

    fn question(body: QuestionBody) -> Question {
        Question {
            id: "q".into(),
            module_id: "m".into(),
            prompt: "?".into(),
            picture: None,
            hint: "hint".into(),
            explain: "because".into(),
            body,
        }
    }

    fn opt(t: &str) -> Opt {
        Opt { text: t.into(), emoji: None }
    }

    #[test]
    fn grades_every_kind() {
        let choice = question(QuestionBody::Choice { options: vec![opt("a"), opt("b")], answer: 1 });
        assert!(is_correct(&choice, &Answer::Choice { index: 1 }));
        assert!(!is_correct(&choice, &Answer::Choice { index: 0 }));
        assert!(!is_correct(&choice, &Answer::Truefalse { value: true }), "wrong kind is wrong");

        let tf = question(QuestionBody::Truefalse { answer: false });
        assert!(is_correct(&tf, &Answer::Truefalse { value: false }));

        let multi = question(QuestionBody::Multi { options: vec![opt("a"), opt("b"), opt("c")], answers: vec![0, 2] });
        assert!(is_correct(&multi, &Answer::Multi { indices: vec![2, 0] }));
        assert!(!is_correct(&multi, &Answer::Multi { indices: vec![0] }));

        let order = question(QuestionBody::Order { items: vec![opt("1"), opt("2"), opt("3")] });
        assert!(is_correct(&order, &Answer::Order { order: vec![0, 1, 2] }));
        assert!(!is_correct(&order, &Answer::Order { order: vec![1, 0, 2] }));

        let sort = question(QuestionBody::Sort {
            bins: vec![opt("x"), opt("y")],
            items: vec![
                SortItem { text: "a".into(), emoji: None, bin: 1 },
                SortItem { text: "b".into(), emoji: None, bin: 0 },
            ],
        });
        assert!(is_correct(&sort, &Answer::Sort { placements: vec![1, 0] }));
        assert!(!is_correct(&sort, &Answer::Sort { placements: vec![1, 1] }));
        assert_eq!(correct_answer(&sort), Answer::Sort { placements: vec![1, 0] });
    }

    #[test]
    fn hint_first_then_reveal() {
        let q = question(QuestionBody::Truefalse { answer: true });
        let wrong = Answer::Truefalse { value: false };
        let first = check(&q, &wrong, 1);
        assert_eq!(first.outcome, Outcome::TryAgain);
        assert_eq!(first.hint.as_deref(), Some("hint"));
        assert!(first.correct_answer.is_none());
        let second = check(&q, &wrong, 2);
        assert_eq!(second.outcome, Outcome::Revealed);
        assert_eq!(second.correct_answer, Some(Answer::Truefalse { value: true }));
        assert_eq!(check(&q, &Answer::Truefalse { value: true }, 1).outcome, Outcome::Correct);
    }

    #[test]
    fn every_authored_question_accepts_its_own_answer() {
        let content = crate::content::Content::load().unwrap();
        assert!(!content.bundle.questions.is_empty());
        for q in &content.bundle.questions {
            assert!(is_correct(q, &correct_answer(q)), "{} rejects its own answer", q.id);
            let mut rng = fastrand::Rng::with_seed(3);
            let shown = view(q, &mut rng);
            assert_eq!(shown.id, q.id);
        }
    }

    #[test]
    fn order_views_are_never_pre_solved() {
        let q = question(QuestionBody::Order { items: vec![opt("1"), opt("2")] });
        let mut rng = fastrand::Rng::with_seed(7);
        for _ in 0..20 {
            let QuestionViewBody::Order { items } = view(&q, &mut rng).body else { panic!() };
            assert_eq!(items[0].id, 1);
        }
    }
}
