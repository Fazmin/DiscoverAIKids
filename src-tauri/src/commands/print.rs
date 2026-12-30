//! Printing: certificates, the project poster, the skill map and grown-up reports.
//!
//! `window.print()` works in WebView2 (Windows) and WebKitGTK (Linux), but WebKit on macOS
//! and iOS ignores it unless the app opens the print panel itself. So the page asks here
//! first, and only calls `window.print()` when this says the platform handles it.

use serde::Deserialize;
use tauri::WebviewWindow;

use crate::error::AppResult;
#[cfg(any(target_os = "macos", target_os = "ios"))]
use crate::error::invalid;

/// Where the print button is on the page (CSS pixels), so the iPad panel can point at it.
#[derive(Debug, Clone, Copy, Deserialize)]
#[cfg_attr(not(target_os = "ios"), allow(dead_code))]
pub struct Anchor {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

/// Opens the system print panel for the page. Returns false when the page should call
/// `window.print()` itself instead.
#[tauri::command]
pub fn print_page(window: WebviewWindow, anchor: Option<Anchor>) -> AppResult<bool> {
    #[cfg(target_os = "macos")]
    {
        let _ = anchor;
        window.print().map_err(|e| invalid(format!("Printing isn't available: {e}")))?;
        Ok(true)
    }
    #[cfg(target_os = "ios")]
    {
        ios::print(&window, anchor).map_err(|e| invalid(format!("Printing isn't available: {e}")))?;
        Ok(true)
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = (window, anchor);
        Ok(false)
    }
}

#[cfg(target_os = "ios")]
mod ios {
    use block2::Block;
    use objc2::encode::{Encode, Encoding};
    use objc2::rc::{Allocated, Retained};
    use objc2::runtime::{AnyObject, Bool};
    use objc2::{class, msg_send};
    use tauri::WebviewWindow;

    use super::Anchor;

    /// `UIPrintInfoOutputGeneral`: text and graphics.
    const OUTPUT_GENERAL: isize = 0;

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct CGPoint {
        x: f64,
        y: f64,
    }
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct CGSize {
        width: f64,
        height: f64,
    }
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct CGRect {
        origin: CGPoint,
        size: CGSize,
    }
    // SAFETY: the layouts match CoreGraphics' CGPoint, CGSize and CGRect (CGFloat is f64 on 64-bit).
    unsafe impl Encode for CGPoint {
        const ENCODING: Encoding = Encoding::Struct("CGPoint", &[f64::ENCODING, f64::ENCODING]);
    }
    unsafe impl Encode for CGSize {
        const ENCODING: Encoding = Encoding::Struct("CGSize", &[f64::ENCODING, f64::ENCODING]);
    }
    unsafe impl Encode for CGRect {
        const ENCODING: Encoding = Encoding::Struct("CGRect", &[CGPoint::ENCODING, CGSize::ENCODING]);
    }

    /// Opens the iPad share sheet for the page, pointing at the print button. Its Print
    /// action shows the system print panel, which can also save the page as a PDF.
    ///
    /// The sheet is presented from the web view's own view controller: asking
    /// UIPrintInteractionController to present itself shows nothing in a Tauri app (it
    /// can't find a window to present from, and takes the iPad for an iPhone).
    pub fn print(window: &WebviewWindow, anchor: Option<Anchor>) -> tauri::Result<()> {
        window.with_webview(move |platform| {
            let view = platform.inner().cast::<AnyObject>();
            let controller = platform.view_controller().cast::<AnyObject>();
            // SAFETY: the live WKWebView and its view controller, on the main thread
            // (with_webview); these are public UIKit calls.
            unsafe {
                let formatter: *mut AnyObject = msg_send![view, viewPrintFormatter];
                let info: *mut AnyObject = msg_send![class!(UIPrintInfo), printInfo];
                let _: () = msg_send![info, setOutputType: OUTPUT_GENERAL];
                let name: *mut AnyObject = msg_send![class!(NSString), stringWithUTF8String: c"Discover AI Kids".as_ptr()];
                let _: () = msg_send![info, setJobName: name];
                let objects = [info, formatter];
                let items: *mut AnyObject = msg_send![class!(NSArray), arrayWithObjects: objects.as_ptr(), count: objects.len()];
                let no_activities: *mut AnyObject = std::ptr::null_mut();
                let sheet: Allocated<AnyObject> = msg_send![class!(UIActivityViewController), alloc];
                let sheet: Option<Retained<AnyObject>> = msg_send![sheet, initWithActivityItems: items, applicationActivities: no_activities];
                let Some(sheet) = sheet else { return };
                // On iPad the sheet is a popover: point it at the button, or else the top middle.
                let rect = match anchor {
                    Some(a) => CGRect { origin: CGPoint { x: a.x, y: a.y }, size: CGSize { width: a.width.max(1.0), height: a.height.max(1.0) } },
                    None => {
                        let bounds: CGRect = msg_send![view, bounds];
                        CGRect { origin: CGPoint { x: bounds.size.width / 2.0, y: 0.0 }, size: CGSize { width: 1.0, height: 1.0 } }
                    }
                };
                let popover: *mut AnyObject = msg_send![&*sheet, popoverPresentationController];
                if !popover.is_null() {
                    let _: () = msg_send![popover, setSourceView: view];
                    let _: () = msg_send![popover, setSourceRect: rect];
                }
                let done: Option<&Block<dyn Fn()>> = None;
                let _: () = msg_send![controller, presentViewController: &*sheet, animated: Bool::YES, completion: done];
            }
        })
    }
}
