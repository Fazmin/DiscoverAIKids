//! Where a child is: which lessons are done, which modules are open.
//!
//! Unlock rules: a module opens when the lessons of every prerequisite module
//! are complete. Quizzes earn badges but never block progress. A prerequisite
//! that has no content yet ("coming soon") counts as satisfied when its own
//! prerequisites are, so early releases with gaps still flow.

use std::collections::{HashMap, HashSet};

use rusqlite::{Connection, params};
use serde::Serialize;
use ts_rs::TS;

use crate::content::{Content, Module, ModuleKind};
use crate::error::AppResult;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum ModuleStatus {
    /// Not written yet.
    Soon,
    Locked,
    Available,
    InProgress,
    /// All lessons done; quiz not yet passed.
    Completed,
    /// Quiz passed, badge earned.
    Mastered,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum LessonStatus {
    Locked,
    Available,
    Started,
    Completed,
}

#[derive(Debug, Clone, Copy, Default)]
pub struct QuizBest {
    pub stars: u8,
    pub passed: bool,
    pub attempts: u32,
}

#[derive(Debug, Default)]
pub struct Snapshot {
    pub completed: HashSet<String>,
    /// Lessons started but not finished → saved step index.
    pub started: HashMap<String, u32>,
    pub quiz_best: HashMap<String, QuizBest>,
    pub unlock_all: bool,
}

pub fn snapshot(conn: &Connection, profile_id: i64, unlock_all: bool) -> AppResult<Snapshot> {
    let mut snap = Snapshot { unlock_all, ..Default::default() };
    let mut stmt = conn.prepare("SELECT lesson_id, status, step_index FROM lesson_progress WHERE profile_id = ?1")?;
    let rows = stmt.query_map(params![profile_id], |r| {
        Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, u32>(2)?))
    })?;
    for row in rows {
        let (id, status, step) = row?;
        if status == "completed" {
            snap.completed.insert(id);
        } else {
            snap.started.insert(id, step);
        }
    }
    let mut stmt = conn.prepare(
        "SELECT quiz_id, MAX(stars), MAX(passed), COUNT(*) FROM quiz_attempt WHERE profile_id = ?1 GROUP BY quiz_id",
    )?;
    let rows = stmt.query_map(params![profile_id], |r| {
        Ok((r.get::<_, String>(0)?, QuizBest { stars: r.get(1)?, passed: r.get::<_, i64>(2)? == 1, attempts: r.get(3)? }))
    })?;
    for row in rows {
        let (id, best) = row?;
        snap.quiz_best.insert(id, best);
    }
    Ok(snap)
}

impl Snapshot {
    pub fn lessons_done(&self, m: &Module) -> usize {
        m.lesson_ids.iter().filter(|id| self.completed.contains(*id)).count()
    }

    pub fn all_lessons_done(&self, m: &Module) -> bool {
        m.has_content && self.lessons_done(m) == m.lesson_ids.len()
    }

    pub fn quiz(&self, m: &Module) -> QuizBest {
        m.quiz_id.as_ref().and_then(|q| self.quiz_best.get(q)).copied().unwrap_or_default()
    }

    fn satisfied(&self, content: &Content, m: &Module, depth: u8) -> bool {
        if m.has_content { self.all_lessons_done(m) } else { self.unlocked(content, m, depth + 1) }
    }

    fn unlocked(&self, content: &Content, m: &Module, depth: u8) -> bool {
        if self.unlock_all {
            return true;
        }
        if depth > 32 {
            return false; // guards against an accidental prerequisite cycle
        }
        let prereqs_ok = m.prereqs.iter().all(|id| content.module(id).is_ok_and(|p| self.satisfied(content, p, depth)));
        let electives_done = content
            .modules_for(m.tier)
            .iter()
            .filter(|e| e.kind == ModuleKind::Elective && self.all_lessons_done(e))
            .count() as u32;
        prereqs_ok && electives_done >= m.min_electives
    }

    pub fn module_status(&self, content: &Content, m: &Module) -> ModuleStatus {
        if !m.has_content {
            return ModuleStatus::Soon;
        }
        if self.quiz(m).passed {
            return ModuleStatus::Mastered;
        }
        if self.all_lessons_done(m) {
            return ModuleStatus::Completed;
        }
        if !self.unlocked(content, m, 0) {
            return ModuleStatus::Locked;
        }
        let touched = m.lesson_ids.iter().any(|id| self.completed.contains(id) || self.started.contains_key(id));
        if touched { ModuleStatus::InProgress } else { ModuleStatus::Available }
    }

    /// Lessons inside a module open one after another.
    pub fn lesson_statuses(&self, content: &Content, m: &Module) -> Vec<LessonStatus> {
        let module_open = !matches!(self.module_status(content, m), ModuleStatus::Locked | ModuleStatus::Soon);
        let mut previous_done = true;
        m.lesson_ids
            .iter()
            .map(|id| {
                let status = if self.completed.contains(id) {
                    LessonStatus::Completed
                } else if self.started.contains_key(id) {
                    LessonStatus::Started
                } else if module_open && (previous_done || self.unlock_all) {
                    LessonStatus::Available
                } else {
                    LessonStatus::Locked
                };
                previous_done = status == LessonStatus::Completed;
                status
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn complete_module(snap: &mut Snapshot, m: &Module) {
        for id in &m.lesson_ids {
            snap.completed.insert(id.clone());
        }
    }

    #[test]
    fn first_module_is_open_and_coming_soon_gaps_are_skipped() {
        let content = Content::load().unwrap();
        let mut snap = Snapshot::default();
        let tier1 = content.modules_for(1);
        let with_content: Vec<&&Module> = tier1.iter().filter(|m| m.has_content).collect();
        assert_eq!(snap.module_status(&content, with_content[0]), ModuleStatus::Available);
        if let Some(second) = with_content.get(1) {
            assert_eq!(snap.module_status(&content, second), ModuleStatus::Locked);
        }

        complete_module(&mut snap, with_content[0]);
        assert_eq!(snap.module_status(&content, with_content[0]), ModuleStatus::Completed);
        if let Some(second) = with_content.get(1) {
            assert_eq!(
                snap.module_status(&content, second),
                ModuleStatus::Available,
                "the next module with content opens even if modules in between are still being written"
            );
        }
        for m in &tier1 {
            if !m.has_content {
                assert_eq!(snap.module_status(&content, m), ModuleStatus::Soon);
            }
        }
    }

    #[test]
    fn lessons_open_in_order() {
        let content = Content::load().unwrap();
        let m = content.modules_for(1).into_iter().find(|m| m.has_content).unwrap();
        let mut snap = Snapshot::default();
        let s = snap.lesson_statuses(&content, m);
        assert_eq!(s[0], LessonStatus::Available);
        assert!(s[1..].iter().all(|s| *s == LessonStatus::Locked));
        snap.completed.insert(m.lesson_ids[0].clone());
        let s = snap.lesson_statuses(&content, m);
        assert_eq!((s[0], s[1]), (LessonStatus::Completed, LessonStatus::Available));
    }

    #[test]
    fn unlock_all_opens_everything_with_content() {
        let content = Content::load().unwrap();
        let snap = Snapshot { unlock_all: true, ..Default::default() };
        for m in content.modules_for(2) {
            let status = snap.module_status(&content, m);
            assert!(if m.has_content { status == ModuleStatus::Available } else { status == ModuleStatus::Soon });
        }
    }
}
