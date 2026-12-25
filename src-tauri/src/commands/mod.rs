//! Every function the UI can call. Arguments arrive in camelCase from TypeScript.
//! The web edition calls the same functions through `web.rs`; the ones that open native
//! dialogs or windows exist only in the app.

#[cfg(not(target_arch = "wasm32"))]
pub mod appearance;
#[cfg(not(target_arch = "wasm32"))]
pub mod backup;
pub mod badges;
pub mod cosmetics;
pub mod graduation;
pub mod grownups;
pub mod learn;
#[cfg(not(target_arch = "wasm32"))]
pub mod print;
pub mod profiles;
pub mod project;
pub mod quiz;
pub mod review;
pub mod words;
