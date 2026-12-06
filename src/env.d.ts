/// <reference types="vite/client" />

declare module '@grove/ui' {
  import type { ComponentType } from 'react';
  export const WindowFrame: ComponentType<Record<string, unknown>>;
  export const WindowStatusBar: ComponentType<Record<string, unknown>>;
}

interface Window {
  grove?: any;
}
