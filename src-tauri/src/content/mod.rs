//! The learning content: modules, lessons, questions, quizzes, badges and ranks.
//!
//! Content is authored as YAML in `content/`, compiled by `scripts/build-content.mjs`
//! into one JSON bundle, and embedded in the binary. Rust is the authority for
//! content and rules: correct answers never leave this crate.

use std::collections::HashMap;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::error::{AppError, AppResult, invalid};

const BUNDLE_JSON: &str = include_str!(concat!(env!("CARGO_MANIFEST_DIR"), "/../content-dist/content.json"));

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Bundle {
    pub version: String,
    pub modules: Vec<Module>,
    pub lessons: Vec<Lesson>,
    pub questions: Vec<Question>,
    pub quizzes: Vec<Quiz>,
    pub badges: Vec<Badge>,
    pub ranks: Vec<Rank>,
    #[serde(default)]
    pub cosmetics: Vec<Cosmetic>,
}

// ---------------------------------------------------------------- modules

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum ModuleKind {
    World,
    Core,
    Elective,
    Capstone,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Grownups {
    pub summary: String,
    pub discuss: Vec<String>,
    pub unplugged: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Job {
    pub title: String,
    pub icon: String,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Module {
    pub id: String,
    pub tier: u8,
    pub number: u32,
    pub kind: ModuleKind,
    pub title: String,
    pub subtitle: String,
    /// A line Bit says on the module page.
    pub intro: Option<String>,
    pub icon: String,
    pub color: String,
    pub big_ideas: Vec<String>,
    pub prereqs: Vec<String>,
    pub min_electives: u32,
    pub has_content: bool,
    pub lesson_ids: Vec<String>,
    pub quiz_id: Option<String>,
    pub badge_id: String,
    pub summary: Option<String>,
    pub grownups: Option<Grownups>,
    pub job: Option<Job>,
    /// When fast-changing content (the "AI Today" pack) was last checked, e.g. `2026-12`.
    #[serde(default)]
    pub updated: Option<String>,
}

// ---------------------------------------------------------------- lessons

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Lesson {
    pub id: String,
    pub module_id: String,
    pub number: u32,
    pub title: String,
    pub minutes: u32,
    pub steps: Vec<Step>,
    /// Word Bank (Tier 1) / glossary (Tier 2) entries collected by finishing the lesson.
    #[serde(default)]
    pub words: Vec<Word>,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Word {
    pub id: String,
    pub term: String,
    pub emoji: Option<String>,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[serde(tag = "type", rename_all = "camelCase")]
#[ts(export)]
pub enum Step {
    Story {
        mood: Option<String>,
        emoji: Option<String>,
        lines: Vec<String>,
    },
    Concept {
        title: Option<String>,
        text: String,
        visual: Option<String>,
        emoji: Option<String>,
        #[serde(default)]
        challenge: bool,
    },
    Activity {
        component: String,
        title: Option<String>,
        instructions: String,
        props: serde_json::Value,
    },
    Checkpoint {
        #[serde(rename = "questionId")]
        question_id: String,
    },
    DidYouKnow {
        id: String,
        text: String,
        emoji: Option<String>,
    },
    Reflect {
        prompt: String,
    },
    Celebrate {
        text: Option<String>,
    },
}

// ---------------------------------------------------------------- questions

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Opt {
    pub text: String,
    pub emoji: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SortItem {
    pub text: String,
    pub emoji: Option<String>,
    pub bin: usize,
}

/// A question with its answer. Only `engine::grading` reads the answer fields;
/// the frontend receives a `QuestionView` without them.
#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum QuestionBody {
    Choice { options: Vec<Opt>, answer: usize },
    Truefalse { answer: bool },
    Multi { options: Vec<Opt>, answers: Vec<usize> },
    /// Items are authored in the correct order and shuffled when shown.
    Order { items: Vec<Opt> },
    Sort { bins: Vec<Opt>, items: Vec<SortItem> },
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Question {
    pub id: String,
    #[allow(dead_code)] // part of the content schema; used by tooling and future review queues
    pub module_id: String,
    pub prompt: String,
    pub picture: Option<String>,
    pub hint: String,
    pub explain: String,
    pub body: QuestionBody,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Quiz {
    pub id: String,
    pub module_id: String,
    #[allow(dead_code)] // part of the content schema
    pub tier: u8,
    pub question_ids: Vec<String>,
    /// How many questions one attempt draws from the bank.
    pub show: usize,
    /// First-try accuracy needed to pass (Tier 2). Tier 1 passes on completion.
    pub pass_percent: u32,
}

// ---------------------------------------------------------------- badges & ranks

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum BadgeCategory {
    Module,
    Skill,
    Curiosity,
    Steady,
    Surprise,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum BadgeRule {
    /// The module's quiz has been passed.
    ModulePassed { module: String },
    LessonsCompleted { at_least: i64 },
    /// At least `count` quizzes with a best score of `at_least` stars.
    QuizStars { at_least: i64, count: i64 },
    /// Sum of a numeric activity metric across all runs.
    ActivityTotal { activity: String, metric: String, at_least: f64 },
    /// Best single-run value of a numeric activity metric.
    ActivityMax { activity: String, metric: String, at_least: f64 },
    /// Learned on this many different days (not necessarily in a row).
    DistinctDays { at_least: i64 },
    CuriosityCards { at_least: i64 },
    /// Words collected in the Word Bank / glossary (from finished lessons).
    WordsCollected { at_least: i64 },
    /// Module quizzes passed in the profile's tier.
    ModulesPassed { at_least: i64 },
    /// Total Sparks / XP earned.
    XpAtLeast { at_least: i64 },
    BadgeEarned { badge: String },
    /// Memory Boost questions answered right on the first try.
    ReviewsRemembered { at_least: i64 },
}

// ---------------------------------------------------------------- cosmetics

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum Slot {
    Color,
    Hat,
    Antenna,
    Map,
}

/// Something to dress up Bit or decorate the map with. Purely cosmetic.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Cosmetic {
    pub id: String,
    pub slot: Slot,
    pub tier: Option<u8>,
    pub name: String,
    pub icon: String,
    /// A colour's hex value.
    pub value: Option<String>,
    /// What to do to unlock it, in kid words.
    pub hint: String,
    pub unlock: BadgeRule,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Badge {
    pub id: String,
    /// `None` means the badge belongs to both tiers.
    pub tier: Option<u8>,
    pub name: String,
    pub description: String,
    pub icon: String,
    pub color: String,
    pub category: BadgeCategory,
    #[serde(default)]
    pub hidden: bool,
    pub rule: BadgeRule,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Rank {
    pub tier: u8,
    pub name: String,
    pub icon: String,
    pub min_xp: i64,
}

// ---------------------------------------------------------------- index

pub struct Content {
    pub bundle: Bundle,
    modules: HashMap<String, usize>,
    lessons: HashMap<String, usize>,
    questions: HashMap<String, usize>,
    quizzes: HashMap<String, usize>,
    badges: HashMap<String, usize>,
}

fn index<T>(items: &[T], id: impl Fn(&T) -> &str, kind: &str) -> AppResult<HashMap<String, usize>> {
    let mut map = HashMap::with_capacity(items.len());
    for (i, item) in items.iter().enumerate() {
        if map.insert(id(item).to_string(), i).is_some() {
            return Err(invalid(format!("duplicate {kind} id {}", id(item))));
        }
    }
    Ok(map)
}

impl Content {
    pub fn load() -> AppResult<Self> {
        Self::from_json(BUNDLE_JSON)
    }

    pub fn from_json(json: &str) -> AppResult<Self> {
        let bundle: Bundle = serde_json::from_str(json)?;
        let content = Content {
            modules: index(&bundle.modules, |m| &m.id, "module")?,
            lessons: index(&bundle.lessons, |l| &l.id, "lesson")?,
            questions: index(&bundle.questions, |q| &q.id, "question")?,
            quizzes: index(&bundle.quizzes, |q| &q.id, "quiz")?,
            badges: index(&bundle.badges, |b| &b.id, "badge")?,
            bundle,
        };
        content.check_references()?;
        Ok(content)
    }

    /// The build script validates content thoroughly; this is a cheap safety net
    /// so a broken bundle fails at startup instead of mid-lesson.
    fn check_references(&self) -> AppResult<()> {
        for m in &self.bundle.modules {
            for id in &m.lesson_ids {
                self.lesson(id)?;
            }
            for id in &m.prereqs {
                self.module(id)?;
            }
            if let Some(q) = &m.quiz_id {
                self.quiz(q)?;
            }
            if self.badge(&m.badge_id).is_none() {
                return Err(invalid(format!("module {} has unknown badge {}", m.id, m.badge_id)));
            }
        }
        for q in &self.bundle.quizzes {
            for id in &q.question_ids {
                self.question(id)?;
            }
        }
        for l in &self.bundle.lessons {
            for step in &l.steps {
                if let Step::Checkpoint { question_id } = step {
                    self.question(question_id)?;
                }
            }
        }
        Ok(())
    }

    pub fn version(&self) -> &str {
        &self.bundle.version
    }

    pub fn module(&self, id: &str) -> AppResult<&Module> {
        self.modules
            .get(id)
            .map(|&i| &self.bundle.modules[i])
            .ok_or_else(|| AppError::NotFound(format!("module {id}")))
    }

    pub fn lesson(&self, id: &str) -> AppResult<&Lesson> {
        self.lessons
            .get(id)
            .map(|&i| &self.bundle.lessons[i])
            .ok_or_else(|| AppError::NotFound(format!("lesson {id}")))
    }

    pub fn question(&self, id: &str) -> AppResult<&Question> {
        self.questions
            .get(id)
            .map(|&i| &self.bundle.questions[i])
            .ok_or_else(|| AppError::NotFound(format!("question {id}")))
    }

    pub fn quiz(&self, id: &str) -> AppResult<&Quiz> {
        self.quizzes
            .get(id)
            .map(|&i| &self.bundle.quizzes[i])
            .ok_or_else(|| AppError::NotFound(format!("quiz {id}")))
    }

    pub fn badge(&self, id: &str) -> Option<&Badge> {
        self.badges.get(id).map(|&i| &self.bundle.badges[i])
    }

    /// Modules of one tier, in map order.
    pub fn modules_for(&self, tier: u8) -> Vec<&Module> {
        let mut modules: Vec<&Module> = self.bundle.modules.iter().filter(|m| m.tier == tier).collect();
        modules.sort_by_key(|m| m.number);
        modules
    }

    /// Cosmetic items a tier can unlock, in catalogue order.
    pub fn cosmetics_for(&self, tier: u8) -> Vec<&Cosmetic> {
        self.bundle.cosmetics.iter().filter(|c| c.tier.is_none_or(|t| t == tier)).collect()
    }

    pub fn cosmetic(&self, id: &str) -> Option<&Cosmetic> {
        self.bundle.cosmetics.iter().find(|c| c.id == id)
    }

    /// Ranks of one tier, lowest first.
    pub fn ranks_for(&self, tier: u8) -> Vec<&Rank> {
        let mut ranks: Vec<&Rank> = self.bundle.ranks.iter().filter(|r| r.tier == tier).collect();
        ranks.sort_by_key(|r| r.min_xp);
        ranks
    }

    /// Lessons that exist for a tier (for "x of y" progress).
    pub fn lesson_count(&self, tier: u8) -> usize {
        self.modules_for(tier).iter().map(|m| m.lesson_ids.len()).sum()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn embedded_bundle_loads_and_is_consistent() {
        let content = Content::load().expect("content bundle should load");
        assert!(!content.modules_for(1).is_empty());
        assert!(!content.modules_for(2).is_empty());
        assert!(!content.ranks_for(1).is_empty() && !content.ranks_for(2).is_empty());
        for m in &content.bundle.modules {
            assert_eq!(m.has_content, !m.lesson_ids.is_empty(), "{}", m.id);
            for id in &m.lesson_ids {
                assert_eq!(content.lesson(id).unwrap().module_id, m.id);
            }
        }
    }
}
