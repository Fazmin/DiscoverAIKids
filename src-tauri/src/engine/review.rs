//! Memory Boost: short reviews of questions from modules a child has finished,
//! scheduled with Leitner boxes. A question remembered moves to a later box and
//! comes back less often; a question missed goes back to box 1 for tomorrow.
//! Dates are local calendar days (YYYY-MM-DD), so "due" means "due today".

use chrono::{Duration, NaiveDate};
use rusqlite::{Connection, params};

use crate::content::Quiz;
use crate::error::AppResult;

/// Days until the next review, by box (1–5).
const INTERVAL_DAYS: [i64; 5] = [1, 2, 4, 8, 16];
const MAX_BOX: i64 = INTERVAL_DAYS.len() as i64;
/// Questions in one Memory Boost.
pub const SESSION_SIZE: usize = 3;

fn add_days(day: &str, days: i64) -> String {
    NaiveDate::parse_from_str(day, "%Y-%m-%d")
        .map(|d| (d + Duration::days(days)).format("%Y-%m-%d").to_string())
        .unwrap_or_else(|_| day.to_string())
}

/// Puts a finished module's quiz bank into the review schedule (first review tomorrow).
/// Questions already scheduled keep their place.
pub fn enroll(conn: &Connection, profile_id: i64, quiz: &Quiz, today: &str) -> AppResult<()> {
    let due = add_days(today, INTERVAL_DAYS[0]);
    for qid in &quiz.question_ids {
        conn.execute(
            "INSERT OR IGNORE INTO review_item (profile_id, question_id, box, due_at) VALUES (?1, ?2, 1, ?3)",
            params![profile_id, qid, due],
        )?;
    }
    Ok(())
}

/// Questions due today or earlier, lowest box first (the least remembered), at most `limit`.
pub fn due(conn: &Connection, profile_id: i64, today: &str, limit: usize) -> AppResult<Vec<String>> {
    let mut stmt = conn.prepare(
        "SELECT question_id FROM review_item WHERE profile_id = ?1 AND due_at <= ?2
         ORDER BY box, due_at, question_id LIMIT ?3",
    )?;
    let rows = stmt.query_map(params![profile_id, today, limit as i64], |r| r.get(0))?;
    Ok(rows.collect::<Result<_, _>>()?)
}

pub fn due_count(conn: &Connection, profile_id: i64, today: &str) -> AppResult<u32> {
    Ok(conn.query_row(
        "SELECT COUNT(*) FROM review_item WHERE profile_id = ?1 AND due_at <= ?2",
        params![profile_id, today],
        |r| r.get(0),
    )?)
}

/// Moves a reviewed question to its next box. Returns the new box.
pub fn record(conn: &Connection, profile_id: i64, question_id: &str, remembered: bool, today: &str) -> AppResult<i64> {
    let current: i64 = conn
        .query_row(
            "SELECT box FROM review_item WHERE profile_id = ?1 AND question_id = ?2",
            params![profile_id, question_id],
            |r| r.get(0),
        )
        .unwrap_or(1);
    let next = if remembered { (current + 1).min(MAX_BOX) } else { 1 };
    let due = add_days(today, INTERVAL_DAYS[(next - 1) as usize]);
    conn.execute(
        "INSERT INTO review_item (profile_id, question_id, box, due_at, seen, correct) VALUES (?1, ?2, ?3, ?4, 1, ?5)
         ON CONFLICT (profile_id, question_id) DO UPDATE SET
           box = excluded.box, due_at = excluded.due_at, seen = seen + 1, correct = correct + excluded.correct",
        params![profile_id, question_id, next, due, remembered as i64],
    )?;
    Ok(next)
}

/// Debug builds only: moves every review date back, to test scheduling without waiting.
pub fn shift_days(conn: &Connection, profile_id: i64, days: i64) -> AppResult<()> {
    conn.execute(
        "UPDATE review_item SET due_at = date(due_at, ?2) WHERE profile_id = ?1",
        params![profile_id, format!("-{days} days")],
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::content::Content;
    use crate::db;
    use crate::profiles::test_profile;

    #[test]
    fn leitner_boxes_space_out_remembered_questions() {
        let content = Content::load().unwrap();
        let conn = db::open_in_memory().unwrap();
        let p = test_profile(&conn, 1);
        let quiz = content.bundle.quizzes.iter().find(|q| q.tier == 1).unwrap();
        let today = "2026-12-01";

        enroll(&conn, p.id, quiz, today).unwrap();
        assert!(due(&conn, p.id, today, 3).unwrap().is_empty(), "nothing is due the day a module is finished");
        let tomorrow = "2026-12-02";
        let first = due(&conn, p.id, tomorrow, 3).unwrap();
        assert_eq!(first.len(), 3);
        assert_eq!(due_count(&conn, p.id, tomorrow).unwrap() as usize, quiz.question_ids.len());

        // Remembered: box 2, back in 2 days. Missed: box 1, back tomorrow.
        assert_eq!(record(&conn, p.id, &first[0], true, tomorrow).unwrap(), 2);
        assert_eq!(record(&conn, p.id, &first[1], false, tomorrow).unwrap(), 1);
        let later = due(&conn, p.id, "2026-12-03", 100).unwrap();
        assert!(!later.contains(&first[0]) && later.contains(&first[1]));
        assert!(due(&conn, p.id, "2026-12-04", 100).unwrap().contains(&first[0]));

        // Enrolling again never resets progress.
        enroll(&conn, p.id, quiz, tomorrow).unwrap();
        assert!(!due(&conn, p.id, "2026-12-03", 100).unwrap().contains(&first[0]));
    }

    #[test]
    fn boxes_stop_at_the_last_one() {
        let conn = db::open_in_memory().unwrap();
        let p = test_profile(&conn, 1);
        let mut day = "2026-01-01".to_string();
        let mut b = 0;
        for _ in 0..8 {
            b = record(&conn, p.id, "q", true, &day).unwrap();
            day = add_days(&day, 20);
        }
        assert_eq!(b, MAX_BOX);
        assert_eq!(add_days("2026-12-31", 1), "2027-01-01");
    }
}
