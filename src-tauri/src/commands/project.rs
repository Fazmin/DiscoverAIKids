//! The Innovator capstone project: one saved project per child, built up across the
//! capstone's lessons (problem, data, model, fairness check, model card) and printed
//! as a poster. The project's shape belongs to the capstone activities; Rust stores it
//! as JSON, limits its size and keeps it on this computer.

use rusqlite::{OptionalExtension, params};
use serde::Serialize;
use ts_rs::TS;

use crate::db;
use crate::error::{AppResult, invalid};
use crate::profiles;
use crate::state::{AppState, State};

const KIND: &str = "capstone";
/// Plenty for a few hundred short examples and a model card.
const MAX_BYTES: usize = 256 * 1024;

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Project {
    pub title: String,
    #[ts(type = "Record<string, any>")]
    pub data: serde_json::Value,
    pub updated_at: String,
}

pub fn load(conn: &rusqlite::Connection, profile_id: i64) -> AppResult<Option<Project>> {
    let row: Option<(String, String, String)> = conn
        .query_row(
            "SELECT title, data, updated_at FROM creation WHERE profile_id = ?1 AND kind = ?2",
            params![profile_id, KIND],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .optional()?;
    Ok(row.map(|(title, data, updated_at)| Project {
        title,
        data: serde_json::from_str(&data).unwrap_or(serde_json::Value::Null),
        updated_at,
    }))
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn get_project(state: State<'_, AppState>, profile_id: i64) -> AppResult<Option<Project>> {
    load(&state.db(), profile_id)
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn save_project(state: State<'_, AppState>, profile_id: i64, title: String, data: serde_json::Value) -> AppResult<Project> {
    let title: String = title.trim().chars().take(80).collect();
    if !data.is_object() {
        return Err(invalid("a project must be an object"));
    }
    let json = serde_json::to_string(&data)?;
    if json.len() > MAX_BYTES {
        return Err(invalid("this project is too big to save; remove some examples"));
    }
    let mut conn = state.db();
    let tx = conn.transaction()?;
    profiles::get(&tx, profile_id)?;
    let now = db::now();
    let updated = tx.execute(
        "UPDATE creation SET title = ?3, data = ?4, updated_at = ?5 WHERE profile_id = ?1 AND kind = ?2",
        params![profile_id, KIND, title, json, now],
    )?;
    if updated == 0 {
        tx.execute(
            "INSERT INTO creation (profile_id, kind, title, data, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5)",
            params![profile_id, KIND, title, json, now],
        )?;
    }
    tx.commit()?;
    Ok(Project { title, data, updated_at: now })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::profiles::test_profile;

    #[test]
    fn one_project_per_child_round_trips() {
        let conn = db::open_in_memory().unwrap();
        let p = test_profile(&conn, 2);
        assert!(load(&conn, p.id).unwrap().is_none());
        let now = db::now();
        conn.execute(
            "INSERT INTO creation (profile_id, kind, title, data, created_at, updated_at) VALUES (?1, ?2, 'Sorter', '{\"labels\":[\"a\",\"b\"]}', ?3, ?3)",
            params![p.id, KIND, now],
        )
        .unwrap();
        let project = load(&conn, p.id).unwrap().unwrap();
        assert_eq!(project.title, "Sorter");
        assert_eq!(project.data["labels"][1], "b");
    }
}
