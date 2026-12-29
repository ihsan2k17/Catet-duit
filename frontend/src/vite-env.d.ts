/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL web app Apps Script yang /exec (diisi di .env.local atau variabel GitHub). */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
