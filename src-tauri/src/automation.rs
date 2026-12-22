//! Debug builds only: lets the scripts in `scripts/ui/` drive the real app on macOS and
//! iOS, whose WebKit web view has no remote-debugging port. (On Windows the scripts use
//! WebView2's own debugging port, so they never need this.)
//!
//! Off unless `DISCOVER_AI_AUTOMATION=<port>` is set when the app starts. It listens on
//! 127.0.0.1 only, and release builds don't contain it at all.
//!
//! Protocol: one JSON object per line, in both directions. Send
//! `{"id": 1, "js": "return document.title"}` (the body of an async function) and get back
//! `{"id": 1, "ok": true, "value": "Discover AI Kids"}` or `{"id": 1, "ok": false, "error": …}`.
//! The page answers through a Tauri event, so promises are awaited and rejections arrive
//! as they were thrown.
//!
//! On macOS a few requests act on the native window instead of the page (screen
//! recording permission isn't needed for any of them):
//! `{"id": 2, "native": "snapshot", "path": "/abs/shot.png"}` saves what the web view shows,
//! `{"id": 3, "native": "sheet"}` says whether a sheet (such as the print panel) is open, and
//! `{"id": 4, "native": "close-sheet"}` cancels it.

use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::mpsc;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde_json::{Value, json};
use tauri::{AppHandle, Listener, Manager, Runtime};

const RESULT_EVENT: &str = "automation-result";
const TIMEOUT: Duration = Duration::from_secs(60);

type Pending = Arc<Mutex<HashMap<u64, mpsc::Sender<Value>>>>;

pub fn start<R: Runtime>(app: &AppHandle<R>) {
    let Some(port) = std::env::var("DISCOVER_AI_AUTOMATION").ok().and_then(|p| p.parse::<u16>().ok()) else {
        return;
    };
    let pending: Pending = Arc::default();
    let results = pending.clone();
    app.listen_any(RESULT_EVENT, move |event| {
        let Ok(reply) = serde_json::from_str::<Value>(event.payload()) else { return };
        let sender = reply["id"].as_u64().and_then(|id| results.lock().unwrap().remove(&id));
        if let Some(sender) = sender {
            let _ = sender.send(reply);
        }
    });
    let app = app.clone();
    std::thread::spawn(move || {
        let listener = match TcpListener::bind(("127.0.0.1", port)) {
            Ok(listener) => listener,
            Err(err) => return eprintln!("automation: can't listen on 127.0.0.1:{port}: {err}"),
        };
        eprintln!("automation: listening on 127.0.0.1:{port}");
        for stream in listener.incoming().flatten() {
            let (app, pending) = (app.clone(), pending.clone());
            std::thread::spawn(move || serve(stream, &app, &pending));
        }
    });
}

fn serve<R: Runtime>(stream: TcpStream, app: &AppHandle<R>, pending: &Pending) {
    let Ok(mut out) = stream.try_clone() else { return };
    if let Some(webview) = app.get_webview_window("main") {
        native::keep_rendering(&webview);
    }
    for line in BufReader::new(stream).lines() {
        let Ok(line) = line else { return };
        if line.trim().is_empty() {
            continue;
        }
        let reply = match serde_json::from_str::<Value>(&line) {
            Ok(request) => run(app, pending, &request),
            Err(err) => json!({ "id": null, "ok": false, "error": format!("bad request: {err}") }),
        };
        if writeln!(out, "{reply}").is_err() {
            return;
        }
    }
}

fn run<R: Runtime>(app: &AppHandle<R>, pending: &Pending, request: &Value) -> Value {
    let id = request["id"].as_u64().unwrap_or(0);
    let fail = |error: String| json!({ "id": id, "ok": false, "error": error });
    let Some(webview) = app.get_webview_window("main") else { return fail("no main window".into()) };
    if let Some(action) = request["native"].as_str() {
        return match native::run(&webview, action, request) {
            Ok(value) => json!({ "id": id, "ok": true, "value": value }),
            Err(error) => fail(error),
        };
    }
    let Some(js) = request["js"].as_str() else { return fail("missing \"js\"".into()) };

    let (sender, receiver) = mpsc::channel();
    pending.lock().unwrap().insert(id, sender);
    let script = format!(
        r#"(async () => {{
  const reply = (r) => window.__TAURI_INTERNALS__.invoke('plugin:event|emit', {{ event: '{RESULT_EVENT}', payload: r }});
  try {{
    const value = await (async () => {{
{js}
    }})();
    await reply({{ id: {id}, ok: true, value: value === undefined ? null : value }});
  }} catch (e) {{
    await reply({{ id: {id}, ok: false, error: e instanceof Error ? String(e.stack || e) : e }});
  }}
}})();"#
    );
    if let Err(err) = webview.eval(script) {
        pending.lock().unwrap().remove(&id);
        return fail(format!("eval failed: {err}"));
    }
    receiver.recv_timeout(TIMEOUT).unwrap_or_else(|_| {
        pending.lock().unwrap().remove(&id);
        fail(format!("no answer within {}s", TIMEOUT.as_secs()))
    })
}

#[cfg(target_os = "macos")]
mod native {
    use std::sync::mpsc;
    use std::time::Duration;

    use block2::RcBlock;
    use objc2::msg_send;
    use objc2::runtime::AnyObject;
    use serde_json::Value;
    use tauri::{Runtime, WebviewWindow};

    /// `NSBitmapImageFileTypePNG`.
    const PNG: usize = 4;

    /// WebKit stops drawing (and pauses animations) while the window is covered by others.
    /// Scripts drive the app in the background, so keep it rendering as if it were in front.
    pub fn keep_rendering<R: Runtime>(webview: &WebviewWindow<R>) {
        let _ = webview.with_webview(|platform| {
            let view = platform.inner().cast::<AnyObject>();
            let selector = objc2::sel!(_setWindowOcclusionDetectionEnabled:);
            // SAFETY: the live WKWebView, on the main thread; the private setter is only
            // called when this WebKit has it.
            unsafe {
                let has: bool = msg_send![view, respondsToSelector: selector];
                if has {
                    let _: () = msg_send![view, _setWindowOcclusionDetectionEnabled: false];
                    // Hiding and showing the view makes WebKit re-check whether it is visible.
                    let _: () = msg_send![view, setHidden: true];
                    let _: () = msg_send![view, setHidden: false];
                }
            }
        });
    }

    pub fn run<R: Runtime>(webview: &WebviewWindow<R>, action: &str, request: &Value) -> Result<Value, String> {
        let (tx, rx) = mpsc::channel::<Result<Value, String>>();
        let action = action.to_string();
        let path = request["path"].as_str().or(request["selector"].as_str()).map(str::to_string);
        webview
            .with_webview(move |platform| {
                let view = platform.inner().cast::<AnyObject>();
                // SAFETY: `view` is the live WKWebView and this closure runs on the main thread.
                unsafe {
                    let window: *mut AnyObject = msg_send![view, window];
                    match action.as_str() {
                        "sheet" => {
                            let sheet: *mut AnyObject = msg_send![window, attachedSheet];
                            let _ = tx.send(Ok(Value::Bool(!sheet.is_null())));
                        }
                        "close-sheet" => {
                            let sheet: *mut AnyObject = msg_send![window, attachedSheet];
                            if !sheet.is_null() {
                                let _: () = msg_send![window, endSheet: sheet, returnCode: 0isize];
                            }
                            let _ = tx.send(Ok(Value::Bool(!sheet.is_null())));
                        }
                        "snapshot" => {
                            let Some(path) = path else {
                                let _ = tx.send(Err("snapshot needs \"path\"".into()));
                                return;
                            };
                            let tx = tx.clone();
                            let done = RcBlock::new(move |image: *mut AnyObject, _error: *mut AnyObject| {
                                let _ = tx.send(save_png(image, &path));
                            });
                            let none: *mut AnyObject = std::ptr::null_mut();
                            let _: () = msg_send![view, takeSnapshotWithConfiguration: none, completionHandler: &*done];
                        }
                        "responds" => {
                            // Diagnostics: does the web view (or its window) answer to a selector?
                            let name = path.clone().unwrap_or_default();
                            let Ok(c_name) = std::ffi::CString::new(name) else {
                                let _ = tx.send(Err("bad selector".into()));
                                return;
                            };
                            let selector = objc2::runtime::Sel::register(&c_name);
                            let view_has: bool = msg_send![view, respondsToSelector: selector];
                            let window_has: bool = msg_send![window, respondsToSelector: selector];
                            let _ = tx.send(Ok(serde_json::json!({ "view": view_has, "window": window_has })));
                        }
                        other => {
                            let _ = tx.send(Err(format!("unknown native action {other:?}")));
                        }
                    }
                }
            })
            .map_err(|e| e.to_string())?;
        rx.recv_timeout(Duration::from_secs(20)).map_err(|_| "native action timed out".to_string())?
    }

    /// Writes an `NSImage` as PNG.
    unsafe fn save_png(image: *mut AnyObject, path: &str) -> Result<Value, String> {
        if image.is_null() {
            return Err("the web view returned no snapshot".into());
        }
        // SAFETY: plain AppKit calls on a valid NSImage, on the main thread.
        unsafe {
            let tiff: *mut AnyObject = msg_send![image, TIFFRepresentation];
            let rep: *mut AnyObject = msg_send![objc2::class!(NSBitmapImageRep), imageRepWithData: tiff];
            let props: *mut AnyObject = msg_send![objc2::class!(NSDictionary), dictionary];
            let png: *mut AnyObject = msg_send![rep, representationUsingType: PNG, properties: props];
            if png.is_null() {
                return Err("couldn't encode the snapshot".into());
            }
            let bytes: *const u8 = msg_send![png, bytes];
            let len: usize = msg_send![png, length];
            std::fs::write(path, std::slice::from_raw_parts(bytes, len)).map_err(|e| e.to_string())?;
        }
        Ok(Value::String(path.to_string()))
    }
}

#[cfg(not(target_os = "macos"))]
mod native {
    use serde_json::Value;
    use tauri::{Runtime, WebviewWindow};

    pub fn keep_rendering<R: Runtime>(_: &WebviewWindow<R>) {}

    pub fn run<R: Runtime>(_: &WebviewWindow<R>, action: &str, _: &Value) -> Result<Value, String> {
        Err(format!("native action {action:?} is only available on macOS"))
    }
}
