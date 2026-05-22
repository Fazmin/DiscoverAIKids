//! Ranks are titles earned from total XP, defined per tier in `content/ranks.yaml`.

use serde::Serialize;
use ts_rs::TS;

use crate::content::Content;

#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct RankView {
    pub name: String,
    pub icon: String,
    pub min_xp: i64,
}

#[derive(Debug, Clone, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct XpSummary {
    pub total: i64,
    pub rank: RankView,
    pub next_rank: Option<RankView>,
}

pub fn summary(content: &Content, tier: u8, xp: i64) -> XpSummary {
    let ranks = content.ranks_for(tier);
    let view = |r: &&crate::content::Rank| RankView { name: r.name.clone(), icon: r.icon.clone(), min_xp: r.min_xp };
    let rank = ranks
        .iter()
        .rev()
        .find(|r| r.min_xp <= xp)
        .or(ranks.first())
        .map(view)
        .unwrap_or(RankView { name: "Learner".into(), icon: "🌱".into(), min_xp: 0 });
    let next_rank = ranks.iter().find(|r| r.min_xp > xp).map(view);
    XpSummary { total: xp, rank, next_rank }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rank_follows_thresholds() {
        let content = Content::load().unwrap();
        let ranks = content.ranks_for(1);
        let start = summary(&content, 1, 0);
        assert_eq!(start.rank.name, ranks[0].name);
        assert_eq!(start.next_rank.as_ref().unwrap().name, ranks[1].name);
        let second = summary(&content, 1, ranks[1].min_xp);
        assert_eq!(second.rank.name, ranks[1].name);
        let top = summary(&content, 1, 1_000_000);
        assert!(top.next_rank.is_none());
    }
}
