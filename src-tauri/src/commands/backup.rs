//! Backup and restore for grown-ups. The files are chosen in the system's own save and
//! open dialogs, opened from here, so the web page never hands the app a file path.

use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

use crate::backup::{self, BackupSummary, EXTENSION};
use crate::db;
use crate::error::{AppResult, invalid};
use crate::state::AppState;

/// Asks where to save a backup and writes it there. Returns the file's name, or None if cancelled.
#[tauri::command]
pub async fn save_backup(app: AppHandle, state: State<'_, AppState>) -> AppResult<Option<String>> {
    state.require_grownup()?;
    let name = format!("Discover AI Kids backup {}.{EXTENSION}", db::today());
    #[cfg(mobile)]
    {
        // iOS can't hand the app a place to write to; it can only export a file that already
        // exists. So the backup goes into the app's Documents folder first (the Files app shows
        // it under On My iPad › Discover AI Kids), then the grown-up may copy it elsewhere,
        // such as iCloud Drive. Cancelling that still leaves the backup in Documents.
        use tauri::Manager;
        let docs = app.path().document_dir().map_err(|_| invalid("The app's Documents folder isn't available."))?;
        std::fs::create_dir_all(&docs)?;
        let path = docs.join(&name);
        backup::write(&state.db(), &path)?;
        let _ = app.dialog().file().set_file_name(&name).blocking_save_file();
        return Ok(Some(name));
    }
    #[cfg(desktop)]
    let Some(picked) = app
        .dialog()
        .file()
        .set_title("Save a backup")
        .set_file_name(&name)
        .add_filter("Discover AI Kids backup", &[EXTENSION])
        .blocking_save_file()
    else {
        return Ok(None);
    };
    #[cfg(desktop)]
    {
        let path = picked.into_path().map_err(|_| invalid("That place can't be saved to. Try another folder."))?;
        backup::write(&state.db(), &path)?;
        Ok(Some(path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or(name)))
    }
}

/// Asks for a backup file and says what's in it. Nothing changes until `restore_backup`.
#[tauri::command]
pub async fn choose_backup(app: AppHandle, state: State<'_, AppState>) -> AppResult<Option<BackupSummary>> {
    state.require_grownup()?;
    let Some(picked) = app
        .dialog()
        .file()
        .set_title("Choose a backup to restore")
        .add_filter("Discover AI Kids backup", &[EXTENSION])
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    let path = picked.into_path().map_err(|_| invalid("That file can't be opened."))?;
    let summary = backup::inspect(&path)?;
    *state.pending_restore() = Some(path);
    Ok(Some(summary))
}

/// Restores the backup chosen with `choose_backup`. The progress it replaces is kept in
/// the app's data folder as `before-restore-<time>.db`.
#[tauri::command]
pub fn restore_backup(state: State<'_, AppState>) -> AppResult<BackupSummary> {
    state.require_grownup()?;
    let path = state.pending_restore().take().ok_or_else(|| invalid("Choose a backup first."))?;
    let stamp = chrono::Local::now().format("%Y-%m-%d-%H%M%S");
    let safety = state.data_dir().join(format!("before-restore-{stamp}.db"));
    let summary = backup::restore(&mut state.db(), &path, &safety)?;
    // Quizzes in progress belonged to the old data.
    state.quizzes().clear();
    Ok(summary)
}
