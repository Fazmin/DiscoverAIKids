// Launches the release build three times and measures startup and memory.
//
//   npm run tauri build && node scripts/perf.mjs
//
// Close any running copy of the app first: the app allows one copy at a time. The release
// build uses the real app-data folder (%APPDATA%\com.discoveraikids.desktop), so run it
// on a build machine, not a family computer.
import { spawn, execSync } from 'node:child_process';
import { chromium } from 'playwright-core';
const exe = 'src-tauri/target/release/discover-ai-kids.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
for (let run = 0; run < 3; run++) {
  const t0 = Date.now();
  const child = spawn(exe, [], { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=9340' }, stdio: 'ignore' });
  let browser;
  for (let i = 0; i < 100 && !browser; i++) {
    try { browser = await chromium.connectOverCDP('http://127.0.0.1:9340'); } catch { await wait(100); }
  }
  const page = browser.contexts()[0].pages().find((p) => /tauri\.localhost/.test(p.url())) ?? browser.contexts()[0].pages()[0];
  await page.waitForLoadState('load');
  try {
    await page.waitForFunction(() => document.querySelector('main')?.innerText.trim().length > 0, null, { timeout: 15000 });
  } catch (e) {
    await page.screenshot({ path: '.verify/shots/release-first.png' });
    console.log('no content:', page.url(), await page.evaluate(() => document.documentElement.outerHTML.slice(0, 600)));
    child.kill();
    process.exit(1);
  }
  const m = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
    return { origin: performance.timeOrigin, load: nav.loadEventEnd, dcl: nav.domContentLoadedEventEnd, fcp, heap: performance.memory?.usedJSHeapSize, url: location.href, h1: (document.querySelector('h1, h2')?.textContent ?? '').trim() };
  });
  const readyAt = Date.now();
  await wait(4000); // settle, then measure memory
  // Working set of the app and its WebView2 processes.
  const ps = execSync(
    `powershell -NoProfile -Command "$p=Get-CimInstance Win32_Process; $ids=@(${child.pid}); while ($true) { $more=@($p | ? { $ids -contains $_.ParentProcessId -and $ids -notcontains $_.ProcessId } | % { $_.ProcessId }); if ($more.Count -eq 0) { break }; $ids += $more }; ($p | ? { $ids -contains $_.ProcessId } | Measure-Object PrivatePageCount -Sum).Sum"`,
  ).toString().trim();
  results.push({
    run,
    
    launchToContentMs: readyAt - t0,
    domContentLoadedMs: Math.round(m.dcl),
    jsHeapMB: +(m.heap / 1e6).toFixed(1),
    privateMB: Math.round(Number(ps) / 1e6),
    screen: m.h1,
  });
  await browser.close();
  child.kill();
  await wait(1500);
}
console.table(results);
