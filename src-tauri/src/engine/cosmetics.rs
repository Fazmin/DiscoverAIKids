//! Unlocking Bit's parts and map themes. Items unlock by the same declarative rules
//! as badges, are recorded once in `cosmetic_unlock`, and can never be lost.

use std::collections::HashSet;

use rusqlite::{Connection, params};
use serde::Serialize;
use ts_rs::TS;

use crate::content::{Content, Cosmetic, Slot};
use crate::db;
use crate::engine::badges;
use crate::error::AppResult;

#[derive(Debug, Clone, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CosmeticView {
    pub id: String,
    pub slot: Slot,
    pub name: String,
    pub icon: String,
    pub value: Option<String>,
    pub hint: String,
    pub unlocked: bool,
}

pub fn view(c: &Cosmetic, unlocked: bool) -> CosmeticView {
    CosmeticView {
        id: c.id.clone(),
        slot: c.slot,
        name: c.name.clone(),
        icon: c.icon.clone(),
        value: c.value.clone(),
        hint: c.hint.clone(),
        unlocked,
    }
}

pub fn unlocked(conn: &Connection, profile_id: i64) -> AppResult<HashSet<String>> {
    let mut stmt = conn.prepare("SELECT item_id FROM cosmetic_unlock WHERE profile_id = ?1")?;
    let rows = stmt.query_map(params![profile_id], |r| r.get(0))?;
    Ok(rows.collect::<Result<_, _>>()?)
}

/// Unlocks every newly earned item and returns them for celebration.
pub fn evaluate(conn: &Connection, content: &Content, profile_id: i64, tier: u8) -> AppResult<Vec<CosmeticView>> {
    let have = unlocked(conn, profile_id)?;
    let mut new = Vec::new();
    for item in content.cosmetics_for(tier) {
        if have.contains(&item.id) || !badges::rule_met(conn, content, profile_id, &item.unlock)? {
            continue;
        }
        conn.execute(
            "INSERT OR IGNORE INTO cosmetic_unlock (profile_id, item_id, unlocked_at) VALUES (?1, ?2, ?3)",
            params![profile_id, item.id, db::now()],
        )?;
        new.push(view(item, true));
    }
    Ok(new)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::engine::xp;
    use crate::profiles::test_profile;

    #[test]
    fn items_unlock_once_from_progress() {
        let content = Content::load().unwrap();
        let conn = db::open_in_memory().unwrap();
        let p = test_profile(&conn, 1);
        assert!(evaluate(&conn, &content, p.id, 1).unwrap().is_empty(), "nothing is unlocked at the start");
        for id in ["a", "b"] {
            conn.execute(
                "INSERT INTO lesson_progress (profile_id, lesson_id, status, started_at, completed_at)
                 VALUES (?1, ?2, 'completed', ?3, ?3)",
                params![p.id, id, db::now()],
            )
            .unwrap();
            xp::award(&conn, p.id, "lesson", id, 10).unwrap();
        }
        let new = evaluate(&conn, &content, p.id, 1).unwrap();
        assert!(new.iter().any(|c| c.id == "antenna-star"), "got {new:?}");
        assert!(evaluate(&conn, &content, p.id, 1).unwrap().is_empty(), "never twice");
    }

    #[test]
    fn tier_one_items_stay_in_tier_one() {
        let content = Content::load().unwrap();
        // The map slot is the Explorer map theme in Tier 1 and the mission-control backdrop in Tier 2.
        assert!(content.cosmetics_for(1).iter().filter(|c| c.slot == Slot::Map).all(|c| c.id.starts_with("map-")));
        assert!(content.cosmetics_for(2).iter().filter(|c| c.slot == Slot::Map).all(|c| c.id.starts_with("backdrop-")));
        assert!(content.cosmetics_for(2).iter().any(|c| c.slot == Slot::Map));
    }
}
