/** True in the edition that plays in a web browser, false in the Windows, Mac and iPad app. */
export const WEB = import.meta.env.VITE_EDITION === 'web';

/** Where progress is kept, for sentences like "Everything stays …". */
export const HERE = WEB ? 'in this browser' : 'on this computer';
export const DEVICE = WEB ? 'device' : 'computer';
