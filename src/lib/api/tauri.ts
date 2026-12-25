export { invoke } from '@tauri-apps/api/core';

/** The app's own data folder is never cleared by the system. (The web edition has to ask.) */
export async function keepProgress() {}
