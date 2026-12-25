// Page addresses. The app is served from the root, but the web edition lives in a folder
// (…/DiscoverAIKids/play), so every link inside the app goes through here.

import { goto as kitGoto } from '$app/navigation';
import { base } from '$app/paths';

/** `/home` → `/home` in the app, `/DiscoverAIKids/play/home` on the web. */
export const to = (path: string) => (path.startsWith('/') ? base + path : path);

export const goto = (path: string) => kitGoto(to(path));
