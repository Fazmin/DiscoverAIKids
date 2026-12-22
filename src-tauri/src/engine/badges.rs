//! Badge rules are declarative (see `content/badges.yaml`). After any rewarding
//! event, every unearned badge for the profile's tier is re-checked inside the
//! same transaction, so badges are awarded atomically and exactly once.

use std::collections::HashMap;

use rusqlite::{Connection, params};
use serde::Serialize;
use ts_rs::TS;

use crate::content::{Badge, BadgeCategory, BadgeRule, Content};
use crate::db;
use crate::error::AppResult;

#[derive(Debug, Clone, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct BadgeView {
    pub id: String,
    pub name: String,
    pub description: String,
    pub icon: String,
    pub color: String,
    pub category: BadgeCategory,
    pub hidden: bool,
    pub earned_at: Option<String>,
}

/// Hidden badges stay a mystery until earned.
pub fn view(badge: &Badge, earned_at: Option<String>) -> BadgeView {
    if badge.hidden && earned_at.is_none() {
        return BadgeView {
            id: badge.id.clone(),
            name: "Surprise badge".into(),
            description: "Keep exploring to discover this one!".into(),
            icon: "❓".into(),
            color: "#8C90AD".into(),
            category: badge.category,
            hidden: true,
            earned_at: None,
        };
    }
    BadgeView {
        id: badge.id.clone(),
        name: badge.name.clone(),
        description: badge.description.clone(),
        icon: badge.icon.clone(),
        color: badge.color.clone(),
        category: badge.category,
        hidden: badge.hidden,
        earned_at,
    }
}

/// Earned badges for a profile: id → earned_at.
pub fn earned(conn: &Connection, profile_id: i64) -> AppResult<HashMap<String, String>> {
    let mut stmt = conn.prepare("SELECT badge_id, earned_at FROM badge_earned WHERE profile_id = ?1")?;
    let rows = stmt.query_map(params![profile_id], |r| Ok((r.get(0)?, r.get(1)?)))?;
    Ok(rows.collect::<Result<_, _>>()?)
}

/// Badges a profile can see in its album, in a stable order.
pub fn for_tier(content: &Content, tier: u8) -> Vec<&Badge> {
    content.bundle.badges.iter().filter(|b| b.tier.is_none_or(|t| t == tier)).collect()
}

/// Awards every newly satisfied badge and returns them for celebration.
pub fn evaluate(conn: &Connection, content: &Content, profile_id: i64, tier: u8) -> AppResult<Vec<BadgeView>> {
    let have = earned(conn, profile_id)?;
    let mut new = Vec::new();
    for badge in for_tier(content, tier) {
        if have.contains_key(&badge.id) || !rule_met(conn, content, profile_id, &badge.rule)? {
            continue;
        }
        let now = db::now();
        conn.execute(
            "INSERT OR IGNORE INTO badge_earned (profile_id, badge_id, earned_at) VALUES (?1, ?2, ?3)",
            params![profile_id, badge.id, now],
        )?;
        new.push(view(badge, Some(now)));
    }
    Ok(new)
}

fn count(conn: &Connection, sql: &str, params: impl rusqlite::Params) -> AppResult<i64> {
    Ok(conn.query_row(sql, params, |r| r.get(0))?)
}

pub fn rule_met(conn: &Connection, content: &Content, profile_id: i64, rule: &BadgeRule) -> AppResult<bool> {
    Ok(match rule {
        BadgeRule::ModulePassed { module } => {
            let Some(quiz_id) = content.module(module)?.quiz_id.as_ref() else { return Ok(false) };
            count(
                conn,
                "SELECT COUNT(*) FROM quiz_attempt WHERE profile_id = ?1 AND quiz_id = ?2 AND passed = 1",
                params![profile_id, quiz_id],
            )? > 0
        }
        BadgeRule::LessonsCompleted { at_least } => {
            count(
                conn,
                "SELECT COUNT(*) FROM lesson_progress WHERE profile_id = ?1 AND status = 'completed'",
                params![profile_id],
            )? >= *at_least
        }
        BadgeRule::QuizStars { at_least, count: needed } => {
            count(
                conn,
                "SELECT COUNT(*) FROM (SELECT MAX(stars) AS best FROM quiz_attempt
                 WHERE profile_id = ?1 GROUP BY quiz_id) WHERE best >= ?2",
                params![profile_id, at_least],
            )? >= *needed
        }
        BadgeRule::ActivityTotal { activity, metric, at_least } => {
            metric_value(conn, "SUM", profile_id, activity, metric)? >= *at_least
        }
        BadgeRule::ActivityMax { activity, metric, at_least } => {
            metric_value(conn, "MAX", profile_id, activity, metric)? >= *at_least
        }
        BadgeRule::DistinctDays { at_least } => {
            count(
                conn,
                "SELECT COUNT(DISTINCT date(created_at, 'localtime')) FROM xp_event WHERE profile_id = ?1",
                params![profile_id],
            )? >= *at_least
        }
        BadgeRule::CuriosityCards { at_least } => {
            count(
                conn,
                "SELECT COUNT(*) FROM xp_event WHERE profile_id = ?1 AND reason = 'curiosity'",
                params![profile_id],
            )? >= *at_least
        }
        BadgeRule::WordsCollected { at_least } => {
            let done = completed_lessons(conn, profile_id)?;
            let words: usize = done.iter().filter_map(|id| content.lesson(id).ok()).map(|l| l.words.len()).sum();
            words as i64 >= *at_least
        }
        BadgeRule::ModulesPassed { at_least } => {
            let tier = count(conn, "SELECT tier FROM profile WHERE id = ?1", params![profile_id])? as u8;
            let mut passed = 0;
            for m in content.modules_for(tier) {
                let Some(quiz_id) = m.quiz_id.as_ref() else { continue };
                passed += count(
                    conn,
                    "SELECT COUNT(*) > 0 FROM quiz_attempt WHERE profile_id = ?1 AND quiz_id = ?2 AND passed = 1",
                    params![profile_id, quiz_id],
                )?;
            }
            passed >= *at_least
        }
        BadgeRule::ReviewsRemembered { at_least } => {
            count(
                conn,
                "SELECT COALESCE(SUM(correct), 0) FROM review_item WHERE profile_id = ?1",
                params![profile_id],
            )? >= *at_least
        }
        BadgeRule::XpAtLeast { at_least } => crate::engine::xp::total(conn, profile_id)? >= *at_least,
        BadgeRule::BadgeEarned { badge } => {
            count(
                conn,
                "SELECT COUNT(*) FROM badge_earned WHERE profile_id = ?1 AND badge_id = ?2",
                params![profile_id, badge],
            )? > 0
        }
    })
}

/// Ids of the lessons a profile has finished.
pub fn completed_lessons(conn: &Connection, profile_id: i64) -> AppResult<Vec<String>> {
    let mut stmt = conn.prepare("SELECT lesson_id FROM lesson_progress WHERE profile_id = ?1 AND status = 'completed'")?;
    let rows = stmt.query_map(params![profile_id], |r| r.get(0))?;
    Ok(rows.collect::<Result<_, _>>()?)
}

fn metric_value(conn: &Connection, agg: &str, profile_id: i64, activity: &str, metric: &str) -> AppResult<f64> {
    let sql = format!(
        "SELECT COALESCE({agg}(CAST(json_extract(metrics, ?3) AS REAL)), 0)
         FROM activity_result WHERE profile_id = ?1 AND activity_id = ?2"
    );
    Ok(conn.query_row(&sql, params![profile_id, activity, format!("$.{metric}")], |r| r.get(0))?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::engine::xp;
    use crate::profiles::test_profile;

    #[test]
    fn first_lesson_badge_is_awarded_once() {
        let content = Content::load().unwrap();
        let conn = db::open_in_memory().unwrap();
        let p = test_profile(&conn, 1);
        assert!(evaluate(&conn, &content, p.id, 1).unwrap().is_empty());

        conn.execute(
            "INSERT INTO lesson_progress (profile_id, lesson_id, status, started_at, completed_at)
             VALUES (?1, 'x', 'completed', ?2, ?2)",
            params![p.id, db::now()],
        )
        .unwrap();
        xp::award(&conn, p.id, "lesson", "lesson:x", 10).unwrap();
        let new = evaluate(&conn, &content, p.id, 1).unwrap();
        assert!(new.iter().any(|b| b.id == "first-steps"), "got {new:?}");
        assert!(evaluate(&conn, &content, p.id, 1).unwrap().is_empty(), "never twice");
    }

    #[test]
    fn activity_metrics_sum_across_runs() {
        let content = Content::load().unwrap();
        let conn = db::open_in_memory().unwrap();
        let p = test_profile(&conn, 1);
        for _ in 0..3 {
            conn.execute(
                "INSERT INTO activity_result (profile_id, activity_id, lesson_id, metrics, created_at)
                 VALUES (?1, 'FruitSorter', 'l', '{\"labelled\": 8}', ?2)",
                params![p.id, db::now()],
            )
            .unwrap();
        }
        assert_eq!(metric_value(&conn, "SUM", p.id, "FruitSorter", "labelled").unwrap(), 24.0);
        assert_eq!(metric_value(&conn, "MAX", p.id, "FruitSorter", "labelled").unwrap(), 8.0);
        let new = evaluate(&conn, &content, p.id, 1).unwrap();
        assert!(new.iter().any(|b| b.id == "data-chef"), "got {new:?}");
    }

    #[test]
    fn hidden_badges_are_masked_until_earned() {
        let content = Content::load().unwrap();
        let hidden = content.bundle.badges.iter().find(|b| b.hidden).expect("at least one surprise badge");
        assert_eq!(view(hidden, None).icon, "❓");
        assert_eq!(view(hidden, Some(db::now())).name, hidden.name);
    }
}
