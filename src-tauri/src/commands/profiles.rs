use serde::Serialize;
use ts_rs::TS;

use crate::engine::{ranks, xp};
use crate::error::AppResult;
use crate::profiles::{self, NewProfile, Profile, ProfilePatch};
use crate::state::{AppState, State};

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ProfileSummary {
    pub profile: Profile,
    pub total_xp: i64,
    pub rank_name: String,
    pub rank_icon: String,
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn list_profiles(state: State<'_, AppState>) -> AppResult<Vec<ProfileSummary>> {
    let conn = state.db();
    profiles::list(&conn)?
        .into_iter()
        .map(|profile| {
            let total = xp::total(&conn, profile.id)?;
            let rank = ranks::summary(&state.content, profile.tier, total).rank;
            Ok(ProfileSummary { profile, total_xp: total, rank_name: rank.name, rank_icon: rank.icon })
        })
        .collect()
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn get_profile(state: State<'_, AppState>, profile_id: i64) -> AppResult<Profile> {
    profiles::get(&state.db(), profile_id)
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn create_profile(state: State<'_, AppState>, input: NewProfile) -> AppResult<Profile> {
    profiles::create(&state.db(), &input)
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn update_profile(state: State<'_, AppState>, profile_id: i64, patch: ProfilePatch) -> AppResult<Profile> {
    profiles::update(&state.db(), profile_id, &patch)
}
