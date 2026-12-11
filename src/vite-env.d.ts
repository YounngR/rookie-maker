/// <reference types="vite/client" />
declare const __DEV_PANEL__: boolean;
declare module '*.module.css' {
  const classes: Record<string, string>;
  export default classes;
}
