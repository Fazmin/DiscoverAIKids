// Every screen and activity fits a page 744 px wide or more: the desktop window (at least
// 1024 px) and any iPad, upright (744–1032 points) or sideways. iPadOS can also show an app
// in a smaller window; there the page is laid out at 744 px and the web view scales it down
// to fit, as a browser does with a wide website, so nothing is ever cut off. Desktop web
// views ignore the viewport tag.

const MIN_WIDTH = 744;
const NATIVE = 'width=device-width, initial-scale=1';
const FITTED = `width=${MIN_WIDTH}`;

export function fitViewport() {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta) return;
  const update = () => {
    // The window's width in points, whichever of the two layouts is in use (zooming with
    // two fingers changes the width and the scale together, not their product).
    const vv = window.visualViewport;
    const points = vv ? vv.width * vv.scale : window.innerWidth;
    const want = points < MIN_WIDTH - 0.5 ? FITTED : NATIVE;
    if (meta.content !== want) meta.content = want;
  };
  update();
  window.visualViewport?.addEventListener('resize', update);
  window.addEventListener('orientationchange', update);
}
