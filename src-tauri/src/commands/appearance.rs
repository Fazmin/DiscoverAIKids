//! iPad window chrome. The web view fills the screen but starts its page below the status
//! bar, so the strip behind the status bar shows the web view's own background, and the
//! status bar's text follows the system's light or dark mode rather than the app's. This
//! keeps both in step with the app's own look. (Desktop title bars follow it through
//! Tauri's window theme instead: src/lib/state/appearance.ts.)

use tauri::WebviewWindow;

use crate::error::AppResult;

/// `background` is the page's `--bg` colour as `#rrggbb`. Does nothing off iOS.
#[tauri::command]
pub fn set_native_appearance(window: WebviewWindow, dark: bool, background: String) -> AppResult<()> {
    #[cfg(target_os = "ios")]
    ios::apply(&window, dark, parse_hex(&background))
        .map_err(|e| crate::error::invalid(format!("Couldn't match the window to the theme: {e}")))?;
    #[cfg(not(target_os = "ios"))]
    let _ = (window, dark, background);
    Ok(())
}

/// Before the page has drawn anything, the web view shows the launch screen's own colour (in
/// light or dark, like the system), so the app opens without a white or black flash.
#[cfg(target_os = "ios")]
pub fn match_launch_screen(window: &WebviewWindow) -> tauri::Result<()> {
    ios::use_launch_colour(window)
}

/// `#rrggbb` → red, green, blue in 0–1.
#[cfg_attr(not(target_os = "ios"), allow(dead_code))]
fn parse_hex(hex: &str) -> Option<(f64, f64, f64)> {
    let hex = hex.trim().strip_prefix('#')?;
    if hex.len() != 6 {
        return None;
    }
    let channel = |i: usize| u8::from_str_radix(&hex[i..i + 2], 16).ok().map(|v| f64::from(v) / 255.0);
    Some((channel(0)?, channel(2)?, channel(4)?))
}

#[cfg(target_os = "ios")]
mod ios {
    use objc2::runtime::AnyObject;
    use objc2::{class, msg_send};
    use tauri::WebviewWindow;

    /// `UIUserInterfaceStyle`.
    const LIGHT: isize = 1;
    const DARK: isize = 2;

    pub fn use_launch_colour(window: &WebviewWindow) -> tauri::Result<()> {
        window.with_webview(|platform| {
            let webview = platform.inner().cast::<AnyObject>();
            // SAFETY: the live WKWebView, on the main thread (with_webview); public UIKit calls.
            // The colour is in Assets.xcassets, and is nil if it is ever missing.
            unsafe {
                let name: *mut AnyObject = msg_send![class!(NSString), stringWithUTF8String: c"LaunchBackground".as_ptr()];
                let color: *mut AnyObject = msg_send![class!(UIColor), colorNamed: name];
                if !color.is_null() {
                    let scroll: *mut AnyObject = msg_send![webview, scrollView];
                    let _: () = msg_send![webview, setOpaque: false];
                    let _: () = msg_send![webview, setBackgroundColor: color];
                    let _: () = msg_send![scroll, setBackgroundColor: color];
                }
            }
        })
    }

    pub fn apply(window: &WebviewWindow, dark: bool, rgb: Option<(f64, f64, f64)>) -> tauri::Result<()> {
        window.with_webview(move |platform| {
            let webview = platform.inner().cast::<AnyObject>();
            // SAFETY: the live WKWebView, on the main thread (with_webview); public UIKit and
            // WebKit calls (underPageBackgroundColor is iOS 15+, below the app's minimum).
            unsafe {
                if let Some((r, g, b)) = rgb {
                    let color: *mut AnyObject = msg_send![class!(UIColor), colorWithRed: r, green: g, blue: b, alpha: 1.0f64];
                    let scroll: *mut AnyObject = msg_send![webview, scrollView];
                    let _: () = msg_send![webview, setBackgroundColor: color];
                    let _: () = msg_send![scroll, setBackgroundColor: color];
                    let _: () = msg_send![webview, setUnderPageBackgroundColor: color];
                }
                let ui_window: *mut AnyObject = msg_send![webview, window];
                if !ui_window.is_null() {
                    let _: () = msg_send![ui_window, setOverrideUserInterfaceStyle: if dark { DARK } else { LIGHT }];
                }
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use super::parse_hex;

    #[test]
    fn reads_page_colours() {
        assert_eq!(parse_hex("#ffffff"), Some((1.0, 1.0, 1.0)));
        assert_eq!(parse_hex(" #000000 "), Some((0.0, 0.0, 0.0)));
        assert_eq!(parse_hex("#fff"), None);
        assert_eq!(parse_hex("rgb(1, 2, 3)"), None);
    }
}
