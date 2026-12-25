use std::path::Path;
use std::process::Command;

/// Compiles `content/` (YAML) into `content-dist/content.json`, which the
/// Rust core embeds with `include_str!`. The script only rewrites the bundle
/// when its contents change, so unchanged content never forces a rebuild.
fn main() {
    println!("cargo:rerun-if-changed=../content");
    println!("cargo:rerun-if-changed=../scripts/build-content.mjs");

    let bundle = Path::new("../content-dist/content.json");
    match Command::new("node").arg("../scripts/build-content.mjs").status() {
        Ok(status) if status.success() => {}
        Ok(status) => panic!("content build failed ({status}); run `npm run content` to see the errors"),
        Err(err) if bundle.exists() => {
            println!("cargo:warning=could not run node ({err}); using the existing content bundle");
        }
        Err(err) => panic!("could not run node to build the content bundle: {err}"),
    }

    // The web edition (src/web.rs) is a plain WebAssembly module without Tauri.
    if std::env::var("CARGO_CFG_TARGET_ARCH").as_deref() != Ok("wasm32") {
        tauri_build::build();
    }
}
