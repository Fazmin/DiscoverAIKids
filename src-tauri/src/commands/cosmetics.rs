//! Bit's workshop: dress up Bit and pick a map theme with unlocked items.

use serde::Serialize;
use ts_rs::TS;

use crate::content::Slot;
use crate::engine::cosmetics::{self, CosmeticView};
use crate::error::{AppResult, invalid};
use crate::profiles::{self, Profile};
use crate::state::{AppState, State};

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Wardrobe {
    pub items: Vec<CosmeticView>,
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn get_wardrobe(state: State<'_, AppState>, profile_id: i64) -> AppResult<Wardrobe> {
    let conn = state.db();
    let profile = profiles::get(&conn, profile_id)?;
    // Catch up on anything earned before items existed (e.g. after an update).
    cosmetics::evaluate(&conn, &state.content, profile_id, profile.tier)?;
    let have = cosmetics::unlocked(&conn, profile_id)?;
    let items = state
        .content
        .cosmetics_for(profile.tier)
        .into_iter()
        .map(|c| cosmetics::view(c, have.contains(&c.id)))
        .collect();
    Ok(Wardrobe { items })
}

/// Puts an unlocked item on Bit (or the map). `item_id: None` takes the slot's item off;
/// colours are set from the starter swatches with `update_profile` instead.
#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn set_avatar_part(state: State<'_, AppState>, profile_id: i64, slot: Slot, item_id: Option<String>) -> AppResult<Profile> {
    let conn = state.db();
    let profile = profiles::get(&conn, profile_id)?;
    let mut avatar = profile.avatar.clone();
    let item = match &item_id {
        Some(id) => {
            let item = state.content.cosmetic(id).ok_or_else(|| invalid("unknown item"))?;
            if item.slot != slot || item.tier.is_some_and(|t| t != profile.tier) {
                return Err(invalid("that item doesn't go there"));
            }
            if !cosmetics::unlocked(&conn, profile_id)?.contains(id) {
                return Err(invalid("that item is still locked"));
            }
            Some(item)
        }
        None => None,
    };
    match slot {
        Slot::Color => {
            let Some(value) = item.and_then(|i| i.value.clone()) else { return Err(invalid("pick a colour")) };
            avatar.color = value;
        }
        Slot::Hat => avatar.hat = item_id,
        Slot::Antenna => avatar.antenna = item_id,
        Slot::Map => avatar.map = item_id,
    }
    profiles::set_avatar(&conn, profile_id, &avatar)
}
