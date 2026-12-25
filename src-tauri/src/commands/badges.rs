use serde::Serialize;
use ts_rs::TS;

use crate::engine::badges::{self, BadgeView};
use crate::error::AppResult;
use crate::profiles;
use crate::state::{AppState, State};

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct BadgeAlbum {
    pub tier: u8,
    pub earned: u32,
    pub total: u32,
    pub badges: Vec<BadgeView>,
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn list_badges(state: State<'_, AppState>, profile_id: i64) -> AppResult<BadgeAlbum> {
    let conn = state.db();
    let profile = profiles::get(&conn, profile_id)?;
    let earned = badges::earned(&conn, profile_id)?;
    let list: Vec<BadgeView> = badges::for_tier(&state.content, profile.tier)
        .into_iter()
        .map(|b| badges::view(b, earned.get(&b.id).cloned()))
        .collect();
    Ok(BadgeAlbum {
        tier: profile.tier,
        earned: list.iter().filter(|b| b.earned_at.is_some()).count() as u32,
        total: list.len() as u32,
        badges: list,
    })
}
