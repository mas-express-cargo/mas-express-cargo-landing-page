/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the tracking / pickup API, e.g. https://api.masexpresscargo.in */
  readonly API_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
