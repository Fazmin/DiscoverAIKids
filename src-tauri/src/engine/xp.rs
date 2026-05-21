//! The XP ledger (Sparks in Tier 1, XP in Tier 2). Rewards are idempotent:
//! each (reason, source) pair can pay out only once per profile.

use rusqlite::{Connection, params};

use crate::db;
use crate::error::AppResult;

#[derive(Debug, Clone, Copy)]
pub struct XpTable {
    pub lesson: i64,
    pub activity: i64,
    pub quiz_star: i64,
    pub curiosity: i64,
    pub checkpoint: i64,
    /// Each question in a Memory Boost.
    pub review: i64,
}

pub fn table(tier: u8) -> XpTable {
    match tier {
        1 => XpTable { lesson: 10, activity: 5, quiz_star: 5, curiosity: 2, checkpoint: 2, review: 2 },
        _ => XpTable { lesson: 30, activity: 15, quiz_star: 15, curiosity: 5, checkpoint: 5, review: 5 },
    }
}

/// Records a reward. Returns the amount actually granted (0 if already granted before).
pub fn award(conn: &Connection, profile_id: i64, reason: &str, source_id: &str, amount: i64) -> AppResult<i64> {
    let inserted = conn.execute(
        "INSERT OR IGNORE INTO xp_event (profile_id, amount, reason, source_id, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![profile_id, amount, reason, source_id, db::now()],
    )?;
    Ok(if inserted == 1 { amount } else { 0 })
}

pub fn total(conn: &Connection, profile_id: i64) -> AppResult<i64> {
    Ok(conn.query_row(
        "SELECT COALESCE(SUM(amount), 0) FROM xp_event WHERE profile_id = ?1",
        params![profile_id],
        |row| row.get(0),
    )?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::profiles::test_profile;

    #[test]
    fn rewards_are_never_paid_twice() {
        let conn = db::open_in_memory().unwrap();
        let p = test_profile(&conn, 1);
        assert_eq!(award(&conn, p.id, "lesson", "lesson:a", 10).unwrap(), 10);
        assert_eq!(award(&conn, p.id, "lesson", "lesson:a", 10).unwrap(), 0);
        assert_eq!(award(&conn, p.id, "lesson", "lesson:b", 10).unwrap(), 10);
        assert_eq!(total(&conn, p.id).unwrap(), 20);
    }
}
