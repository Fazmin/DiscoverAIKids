// The website never reads or saves progress. Only the app does (src/lib/api/web.ts).

export async function invoke<T>(command: string, _args?: Record<string, unknown>): Promise<T> {
  throw new Error(`the website has no app behind it (${command})`);
}
export async function keepProgress() {}
