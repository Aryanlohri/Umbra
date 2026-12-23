export interface DesktopPlatformInfo {
  os: string;
  arch: string;
  isTauri: boolean;
}

interface TauriInternals {
  invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

interface TauriEventGlobal {
  listen?: <T>(event: string, handler: (evt: { payload: T }) => void) => Promise<() => void>;
}

function getInternals(): TauriInternals | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { __TAURI_INTERNALS__?: TauriInternals };
  return w.__TAURI_INTERNALS__ ?? null;
}

/** True only when Umbra is running inside the native Tauri v2 desktop wrapper. */
export function isDesktopApp(): boolean {
  return Boolean(getInternals()?.invoke);
}

/** Safely invokes a Rust command in Tauri v2, returning null in standard web browsers. */
export async function invokeDesktop<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
  const invoke = getInternals()?.invoke;
  if (!invoke) return null;
  try {
    return await invoke<T>(cmd, args);
  } catch {
    return null;
  }
}

/** Subscribes to a native Tauri event when running inside the desktop shell. */
export async function listenDesktopEvent<T = unknown>(
  event: string,
  handler: (payload: T) => void,
): Promise<() => void> {
  if (typeof window === 'undefined') return () => {};
  const w = window as unknown as { __TAURI__?: { event?: TauriEventGlobal } };
  const listen = w.__TAURI__?.event?.listen;
  if (!listen) return () => {};
  try {
    return await listen<T>(event, (evt) => handler(evt.payload));
  } catch {
    return () => {};
  }
}

export async function getDesktopInfo(): Promise<DesktopPlatformInfo> {
  const native = await invokeDesktop<DesktopPlatformInfo>('get_platform_info');
  if (native) return native;
  return {
    os: typeof navigator !== 'undefined' ? navigator.platform : 'web',
    arch: 'browser',
    isTauri: false,
  };
}
