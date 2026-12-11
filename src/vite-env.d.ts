/// <reference types="vite/client" />
declare const __DEV_PANEL__: boolean;
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}
declare module '*.module.css' {
  const classes: Record<string, string>;
  export default classes;
}
