// Printing certificates, posters, the skill map and grown-up reports.
//
// WebView2 (Windows) prints with window.print(). WebKit on macOS and iPad ignores
// window.print() unless the app opens the print panel itself, so Rust does it there
// (src-tauri/src/commands/print.rs) and says whether it did.

import { api } from '$lib/api';
import { isTauri } from '$lib/state/appearance';

/** Use as a click handler: on iPad the print panel points at the button that was tapped. */
export async function printPage(event?: Event) {
  if (isTauri()) {
    const target = event?.currentTarget;
    const r = target instanceof Element ? target.getBoundingClientRect() : null;
    try {
      if (await api.printPage(r && { x: r.x, y: r.y, width: r.width, height: r.height })) return;
    } catch {
      /* fall through to the page's own print */
    }
  }
  window.print();
}
