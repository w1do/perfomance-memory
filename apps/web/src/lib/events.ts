import { useEffect, useRef } from 'react';

export const FOCUS_MIC_EVENT = 'pm:focus-mic';
export const MCP_OPEN_EVENT = 'pm:mcp-open';
export const HELP_OPEN_EVENT = 'pm:help-open';
export const FILL_CAPTURE_EVENT = 'pm:fill-capture';

export function emit(name: string, detail?: unknown): void {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

export function useWindowEvent(name: string, handler: (e: Event) => void): void {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    const listener = (e: Event) => ref.current(e);
    window.addEventListener(name, listener);
    return () => window.removeEventListener(name, listener);
  }, [name]);
}
