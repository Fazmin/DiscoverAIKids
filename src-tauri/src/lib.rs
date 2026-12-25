//! Discover AI Kids: the Rust core. It owns the content, the rules and the
//! database; the Svelte UI only presents and interacts.
//!
//! It builds two ways: as the Tauri app (`run`), and as a WebAssembly module for playing in
//! a browser (`web.rs`). Both use the same commands, rules and content.

mod commands;
#[cfg(all(debug_assertions, not(target_arch = "wasm32")))]
mod automation;
mod backup;
mod content;
mod db;
mod engine;
mod error;
mod profiles;
mod state;
#[cfg(target_arch = "wasm32")]
mod web;

#[cfg(not(target_arch = "wasm32"))]
use tauri::Manager;

#[cfg(not(target_arch = "wasm32"))]
use crate::commands::{appearance, backup as backup_cmds, badges, cosmetics, graduation, grownups, learn, print, profiles as profile_cmds, project, quiz, review, words};

#[cfg(not(target_arch = "wasm32"))]
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    // Windows, macOS and Linux. (On iPad the system keeps one copy running and restores it.)
    #[cfg(desktop)]
    let builder = builder
        // Must be registered first: a second launch focuses the existing window.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_window_state::Builder::default().build());
    builder
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Debug builds can point at a scratch folder (used by automated UI checks).
            let dir = match std::env::var_os("DISCOVER_AI_DATA_DIR") {
                Some(custom) if cfg!(debug_assertions) => std::path::PathBuf::from(custom),
                _ => app.path().app_data_dir()?,
            };
            std::fs::create_dir_all(&dir)?;
            let conn = db::open(&dir.join("discover-ai-kids.db"))?;
            let content = content::Content::load()?;
            app.manage(state::AppState::new(conn, content, dir));
            #[cfg(target_os = "ios")]
            if let Some(window) = app.get_webview_window("main") {
                appearance::match_launch_screen(&window)?;
            }
            // Debug builds only, and only when asked for: see automation.rs.
            #[cfg(debug_assertions)]
            automation::start(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            profile_cmds::list_profiles,
            profile_cmds::get_profile,
            profile_cmds::create_profile,
            profile_cmds::update_profile,
            learn::get_tier_map,
            learn::get_module,
            learn::get_lesson,
            learn::start_lesson,
            learn::save_step,
            learn::complete_lesson,
            learn::record_activity,
            learn::record_curiosity,
            learn::check_checkpoint,
            learn::save_reflection,
            learn::get_reflection,
            learn::session_heartbeat,
            quiz::start_quiz,
            quiz::check_answer,
            quiz::finish_quiz,
            badges::list_badges,
            words::get_word_bank,
            review::review_status,
            review::start_review,
            review::finish_review,
            review::dev_skip_days,
            cosmetics::get_wardrobe,
            cosmetics::set_avatar_part,
            graduation::get_graduation,
            project::get_project,
            project::save_project,
            grownups::has_pin,
            grownups::set_pin,
            grownups::verify_pin,
            grownups::grownups_unlocked,
            grownups::lock_grownups,
            grownups::get_app_settings,
            grownups::set_app_settings,
            grownups::set_profile_tier,
            grownups::archive_profile,
            grownups::get_report,
            grownups::get_app_info,
            grownups::get_child_report,
            backup_cmds::save_backup,
            backup_cmds::choose_backup,
            backup_cmds::restore_backup,
            print::print_page,
            appearance::set_native_appearance,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Discover AI Kids");
}

#[cfg(test)]
mod tests {
    /// The web edition lists its commands by hand (`web.rs`): a new command must be added
    /// there too, or to the few that only make sense in the app.
    #[test]
    fn the_web_edition_answers_every_command() {
        const APP_ONLY: [&str; 5] = ["save_backup", "choose_backup", "restore_backup", "print_page", "set_native_appearance"];
        let app = include_str!("lib.rs");
        let web = include_str!("web.rs");
        let list = app.split("generate_handler![").nth(1).and_then(|s| s.split(']').next()).unwrap();
        let commands: Vec<&str> = list.split(',').filter_map(|c| c.trim().rsplit("::").next()).filter(|c| !c.is_empty()).collect();
        assert!(commands.len() > 40, "found only {commands:?}");
        for c in commands {
            assert!(APP_ONLY.contains(&c) || web.contains(&format!("\"{c}\"")), "web.rs doesn't answer {c}");
        }
    }
}
