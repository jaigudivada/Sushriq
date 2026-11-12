/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly PORT?: string;
  readonly NODE_ENV?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
