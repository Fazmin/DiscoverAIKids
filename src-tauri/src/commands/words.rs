//! The Word Bank (Tier 1) / glossary (Tier 2): every term a child has met,
//! collected by finishing the lesson that introduces it.

use std::collections::HashSet;

use serde::Serialize;
use ts_rs::TS;

use crate::content::Word;
use crate::engine::badges;
use crate::error::AppResult;
use crate::profiles;
use crate::state::{AppState, State};

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct WordGroup {
    pub module_id: String,
    pub module_title: String,
    pub module_number: u32,
    pub module_icon: String,
    pub module_color: String,
    /// Collected words, in the order the lessons introduce them.
    pub words: Vec<Word>,
    /// Words in this module not collected yet (shown as empty slots).
    pub missing: u32,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct WordBank {
    pub collected: u32,
    pub total: u32,
    pub groups: Vec<WordGroup>,
}

#[cfg_attr(not(target_arch = "wasm32"), tauri::command)]
pub fn get_word_bank(state: State<'_, AppState>, profile_id: i64) -> AppResult<WordBank> {
    let content = &state.content;
    let (profile, done) = {
        let conn = state.db();
        (profiles::get(&conn, profile_id)?, badges::completed_lessons(&conn, profile_id)?)
    };
    let done: HashSet<String> = done.into_iter().collect();
    let mut groups = Vec::new();
    let (mut collected, mut total) = (0, 0);
    for m in content.modules_for(profile.tier).into_iter().filter(|m| m.has_content) {
        let mut words = Vec::new();
        let mut missing = 0;
        for lesson in m.lesson_ids.iter().filter_map(|id| content.lesson(id).ok()) {
            if done.contains(&lesson.id) {
                words.extend(lesson.words.iter().cloned());
            } else {
                missing += lesson.words.len() as u32;
            }
        }
        collected += words.len() as u32;
        total += words.len() as u32 + missing;
        if words.is_empty() && missing == 0 {
            continue;
        }
        groups.push(WordGroup {
            module_id: m.id.clone(),
            module_title: m.title.clone(),
            module_number: m.number,
            module_icon: m.icon.clone(),
            module_color: m.color.clone(),
            words,
            missing,
        });
    }
    Ok(WordBank { collected, total, groups })
}
