//! Explorer Graduation: the certificate a child earns by passing every World.

use rusqlite::params;
use serde::Serialize;
use tauri::State;
use ts_rs::TS;

use crate::engine::progress;
use crate::error::AppResult;
use crate::profiles;
use crate::state::AppState;

/// The badge that marks graduation (see `content/badges.yaml`).
pub const EXPLORER_GRADUATE: &str = "explorer-graduate";

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct GraduationWorld {
    pub number: u32,
    pub title: String,
    pub icon: String,
    pub color: String,
    pub badge_name: String,
    pub passed: bool,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Graduation {
    pub nickname: String,
    pub tier: u8,
    pub worlds: Vec<GraduationWorld>,
    pub passed: u32,
    pub total: u32,
    /// When the child graduated (RFC 3339), once every World is passed.
    pub graduated_at: Option<String>,
}

#[tauri::command]
pub fn get_graduation(state: State<'_, AppState>, profile_id: i64) -> AppResult<Graduation> {
    let content = &state.content;
    let conn = state.db();
    let profile = profiles::get(&conn, profile_id)?;
    let snap = progress::snapshot(&conn, profile_id, false)?;
    let worlds: Vec<GraduationWorld> = content
        .modules_for(profile.tier)
        .into_iter()
        .map(|m| GraduationWorld {
            number: m.number,
            title: m.title.clone(),
            icon: m.icon.clone(),
            color: m.color.clone(),
            badge_name: content.badge(&m.badge_id).map(|b| b.name.clone()).unwrap_or_default(),
            passed: snap.quiz(m).passed,
        })
        .collect();
    let graduated_at = conn
        .query_row(
            "SELECT earned_at FROM badge_earned WHERE profile_id = ?1 AND badge_id = ?2",
            params![profile_id, EXPLORER_GRADUATE],
            |r| r.get(0),
        )
        .ok();
    Ok(Graduation {
        nickname: profile.nickname,
        tier: profile.tier,
        passed: worlds.iter().filter(|w| w.passed).count() as u32,
        total: worlds.len() as u32,
        worlds,
        graduated_at,
    })
}
