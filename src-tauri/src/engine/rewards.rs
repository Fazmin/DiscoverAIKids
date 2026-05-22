//! Collects everything a child earned from one action, for the celebration layer.

use rusqlite::Connection;
use serde::Serialize;
use ts_rs::TS;

use crate::content::{Content, Word};
use crate::engine::badges::{self, BadgeView};
use crate::engine::cosmetics::{self, CosmeticView};
use crate::engine::ranks::{self, RankView};
use crate::engine::xp;
use crate::error::AppResult;

#[derive(Debug, Clone, Default, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Rewards {
    pub xp_gained: i64,
    pub total_xp: i64,
    pub new_badges: Vec<BadgeView>,
    pub rank_up: Option<RankView>,
    /// Bit parts and map themes unlocked by this action.
    pub new_unlocks: Vec<CosmeticView>,
    /// Words added to the Word Bank / glossary by this action.
    pub new_words: Vec<Word>,
}

/// Usage: `Tally::start`, any number of `award`s, then `finish` — all inside one transaction.
pub struct Tally {
    profile_id: i64,
    tier: u8,
    xp_before: i64,
    gained: i64,
}

impl Tally {
    pub fn start(conn: &Connection, profile_id: i64, tier: u8) -> AppResult<Self> {
        Ok(Self { profile_id, tier, xp_before: xp::total(conn, profile_id)?, gained: 0 })
    }

    pub fn award(&mut self, conn: &Connection, reason: &str, source_id: &str, amount: i64) -> AppResult<()> {
        self.gained += xp::award(conn, self.profile_id, reason, source_id, amount)?;
        Ok(())
    }

    pub fn finish(self, conn: &Connection, content: &Content) -> AppResult<Rewards> {
        let total = xp::total(conn, self.profile_id)?;
        let new_badges = badges::evaluate(conn, content, self.profile_id, self.tier)?;
        // After badges, so an item can depend on a badge earned by the same action.
        let new_unlocks = cosmetics::evaluate(conn, content, self.profile_id, self.tier)?;
        let before = ranks::summary(content, self.tier, self.xp_before).rank;
        let after = ranks::summary(content, self.tier, total).rank;
        let rank_up = (after.min_xp > before.min_xp).then_some(after);
        Ok(Rewards { xp_gained: self.gained, total_xp: total, new_badges, rank_up, new_unlocks, new_words: Vec::new() })
    }
}
