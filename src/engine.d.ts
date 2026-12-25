// What `npm run engine` builds from src-tauri/src/web.rs (git-ignored). Declared here so the
// app can be type-checked without building it.
declare module '$lib/engine/engine.js' {
  export class Engine {
    constructor(saved?: Uint8Array | null);
    load(saved: Uint8Array): void;
    export(): Uint8Array;
    changes(): number;
    inspect(fileName: string, bytes: Uint8Array): string;
    restore(fileName: string, bytes: Uint8Array): string;
    invoke(command: string, args: string): string;
  }
  export default function init(options: { module_or_path: string }): Promise<unknown>;
}
declare module '$lib/engine/engine_bg.wasm?url' {
  const url: string;
  export default url;
}
