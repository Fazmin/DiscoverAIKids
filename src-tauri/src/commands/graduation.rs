//! Graduation: Explorers graduate by passing every World; Innovators earn their
//! certificate by passing the capstone (after the core Labs and at least three electives).

use rusqlite::params;
use serde::Serialize;
use ts_rs::TS;

use crate::commands::project;
use crate::content::ModuleKind;
use crate::engine::progress;
use crate::error::AppResult;
use crate::profiles;
use crate::state::{AppState, State};

/// The badges that mark graduation in each tier (see `content/badges.yaml`).
pub const EXPLORER_GRADUATE: &str = "explorer-graduate";
pub const INNOVATOR_GRADUATE: &str = "innovator-graduate";

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct GraduationWorld {
    pub number: u32,
    pub title: String,
    pub icon: String,
    pub color: String,
    pub badge_name: String,
    pub kind: ModuleKind,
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
    /// When the child graduated (RFC 3339): every World passed, or the capstone passed.
    pub graduated_at: Option<String>,
    /// Innovators: the capstone project's title, for the certificate.
    pub project_title: Option<String>,
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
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
            kind: m.kind,
            passed: snap.quiz(m).passed,
        })
        .collect();
    let graduated_at = conn
        .query_row(
            "SELECT earned_at FROM badge_earned WHERE profile_id = ?1 AND badge_id = ?2",
            params![profile_id, if profile.tier == 1 { EXPLORER_GRADUATE } else { INNOVATOR_GRADUATE }],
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
        project_title: if profile.tier == 2 { project::load(&conn, profile_id)?.map(|p| p.title).filter(|t| !t.is_empty()) } else { None },
    })
}
