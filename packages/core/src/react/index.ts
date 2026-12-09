import { Cause, Effect, Exit } from 'effect';
import {
  type DependencyList,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { OperationalState, TextDirection } from '../types';

// ---------------------------------------------------------------------------
// States: consumer-owned, finite, cancellable on teardown (`/states`)
// ---------------------------------------------------------------------------

export type AsyncState<A, E> =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | { readonly status: 'success'; readonly data: A }
  | { readonly status: 'error'; readonly error: E | Error };

export interface UseAsyncStateOptions {
  readonly enabled?: boolean | undefined;
}

export interface UseAsyncStateReturn<A, E> {
  readonly state: AsyncState<A, E>;
  readonly status: AsyncState<A, E>['status'];
  readonly data: A | undefined;
  readonly error: E | Error | undefined;
  readonly isIdle: boolean;
  readonly isLoading: boolean;
  readonly isBootstrapping: boolean;
  readonly isRefreshing: boolean;
  readonly isSuccess: boolean;
  readonly isError: boolean;
  readonly operationalState: OperationalState;
  readonly refresh: () => void;
  readonly cancel: () => void;
}

interface AsyncSnapshot<A, E> {
  readonly state: AsyncState<A, E>;
  readonly data: A | undefined;
  readonly hasData: boolean;
}

function resolveOperationalState<A, E>(snapshot: AsyncSnapshot<A, E>): OperationalState {
  switch (snapshot.state.status) {
    case 'idle':
      return 'idle';
    case 'loading':
      return snapshot.hasData ? 'pending' : 'bootstrapping';
    case 'success':
      return 'success';
    case 'error':
      return 'failure';
  }
}

function isSameFiber(a: unknown, b: unknown): boolean {
  return a === b;
}

function extractFailureError<E>(cause: Cause.Cause<E>): E | Error {
  const result = Cause.findError(cause);
  if (result._tag === 'Success') {
    return result.success;
  }
  const squashed = Cause.squash(cause);
  if (squashed instanceof Error) {
    return squashed;
  }
  return new Error(Cause.pretty(cause));
}

/**
 * Consumer-owned read State backed by an Effect computation.
 * Automatically interrupts any in-flight Effect fiber on dependency change,
 * manual `refresh`/`cancel`, or component unmount.
 *
 * Preserves previously loaded `data` during `refresh()` so views can distinguish
 * initial `bootstrapping` (no data yet) from non-destructive `pending` refreshes.
 */
export function useAsyncState<A, E>(
  makeEffect: () => Effect.Effect<A, E, never>,
  deps: DependencyList,
  options: UseAsyncStateOptions = {},
): UseAsyncStateReturn<A, E> {
  const enabled = options.enabled ?? true;
  const [snapshot, setSnapshot] = useState<AsyncSnapshot<A, E>>(() =>
    enabled
      ? { state: { status: 'loading' }, data: undefined, hasData: false }
      : { state: { status: 'idle' }, data: undefined, hasData: false },
  );
  const [nonce, setNonce] = useState(0);
  const interruptRef = useRef<((interruptor?: number) => void) | null>(null);
  const makeEffectRef = useRef(makeEffect);
  makeEffectRef.current = makeEffect;
  const isMounted = useRef(true);

  const cancel = useCallback(() => {
    interruptRef.current?.();
    interruptRef.current = null;
  }, []);

  const refresh = useCallback(() => {
    setNonce((n) => n + 1);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: callers control query re-execution via deps and nonce
  useEffect(() => {
    if (!enabled) {
      cancel();
      setSnapshot({ state: { status: 'idle' }, data: undefined, hasData: false });
      return;
    }

    let disposed = false;
    setSnapshot((prev) => ({
      state: { status: 'loading' },
      data: prev.data,
      hasData: prev.hasData,
    }));

    const interrupt = Effect.runCallback(makeEffectRef.current(), {
      onExit: (exit) => {
        if (disposed) {
          return;
        }
        Exit.match(exit, {
          onSuccess: (data) => {
            setSnapshot({
              state: { status: 'success', data },
              data,
              hasData: true,
            });
          },
          onFailure: (cause) => {
            if (Cause.hasInterruptsOnly(cause)) {
              return;
            }
            const error = extractFailureError(cause);
            setSnapshot((prev) => ({
              state: { status: 'error', error },
              data: prev.data,
              hasData: prev.hasData,
            }));
          },
        });
      },
    });

    interruptRef.current = interrupt;

    return () => {
      disposed = true;
      // Only call interrupt and clear the ref if it still belongs to this fiber.
      // isSameFiber checks that we're interrupting the same fiber, not a newer one.
      if (interruptRef.current && isSameFiber(interruptRef.current, interrupt)) {
        interrupt();
        interruptRef.current = null;
      }
      // If the ref belongs to a newer fiber, leave it alone — that fiber's cleanup will handle it.
      isMounted.current = false; // Mark component as unmounted AFTER interrupt
    };
  }, [enabled, nonce, cancel, ...deps]);

  const isLoading = snapshot.state.status === 'loading';
  const operationalState = resolveOperationalState(snapshot);

  return {
    state: snapshot.state,
    status: snapshot.state.status,
    data: snapshot.data,
    error: snapshot.state.status === 'error' ? snapshot.state.error : undefined,
    isIdle: snapshot.state.status === 'idle',
    isLoading,
    isBootstrapping: isLoading && !snapshot.hasData,
    isRefreshing: isLoading && snapshot.hasData,
    isSuccess: snapshot.state.status === 'success',
    isError: snapshot.state.status === 'error',
    operationalState,
    refresh,
    cancel,
  };
}

export type MutationState<A, E> = AsyncState<A, E>;

export interface UseMutationStateReturn<I, A, E> {
  readonly state: MutationState<A, E>;
  readonly status: MutationState<A, E>['status'];
  readonly data: A | undefined;
  readonly error: E | Error | undefined;
  readonly isIdle: boolean;
  readonly isLoading: boolean;
  readonly isSuccess: boolean;
  readonly isError: boolean;
  readonly execute: (input: I) => Promise<Exit.Exit<A, E> | undefined>;
  readonly cancel: () => void;
  readonly reset: () => void;
}

/**
 * Consumer-owned imperative mutation State backed by Effect + AbortController.
 * Cancels any prior in-flight execution and cleans up on unmount so late
 * responses never mutate an unmounted consumer.
 */
export function useMutationState<I, A, E>(
  mutateEffect: (input: I, signal: AbortSignal) => Effect.Effect<A, E, never>,
): UseMutationStateReturn<I, A, E> {
  const [state, setState] = useState<MutationState<A, E>>({ status: 'idle' });
  const mutateEffectRef = useRef(mutateEffect);
  mutateEffectRef.current = mutateEffect;

  const mountedRef = useRef(true);
  const activeCleanupRef = useRef<(() => void) | null>(null);

  const cancel = useCallback(() => {
    activeCleanupRef.current?.();
    activeCleanupRef.current = null;
  }, []);

  const reset = useCallback(() => {
    cancel();
    if (mountedRef.current) {
      setState({ status: 'idle' });
    }
  }, [cancel]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      activeCleanupRef.current?.();
      activeCleanupRef.current = null;
    };
  }, []);

  const execute = useCallback(
    (input: I): Promise<Exit.Exit<A, E> | undefined> => {
      cancel();
      const controller = new AbortController();
      let settled = false;

      if (mountedRef.current) {
        setState({ status: 'loading' });
      }

      return new Promise<Exit.Exit<A, E> | undefined>((resolve) => {
        let interruptFiber: ((interruptor?: number) => void) | null = null;

        const cleanup = (): void => {
          if (settled) {
            return;
          }
          settled = true;
          controller.abort();
          interruptFiber?.();
          resolve(undefined);
        };

        activeCleanupRef.current = cleanup;

        interruptFiber = Effect.runCallback(mutateEffectRef.current(input, controller.signal), {
          onExit: (exit) => {
            if (settled) {
              return;
            }
            settled = true;
            if (activeCleanupRef.current === cleanup) {
              activeCleanupRef.current = null;
            }
            if (mountedRef.current) {
              Exit.match(exit, {
                onSuccess: (data) => {
                  setState({ status: 'success', data });
                },
                onFailure: (cause) => {
                  if (!Cause.hasInterruptsOnly(cause)) {
                    setState({ status: 'error', error: extractFailureError(cause) });
                  }
                },
              });
            }
            resolve(exit);
          },
        });
      });
    },
    [cancel],
  );

  return {
    state,
    status: state.status,
    data: state.status === 'success' ? state.data : undefined,
    error: state.status === 'error' ? state.error : undefined,
    isIdle: state.status === 'idle',
    isLoading: state.status === 'loading',
    isSuccess: state.status === 'success',
    isError: state.status === 'error',
    execute,
    cancel,
    reset,
  };
}

// ---------------------------------------------------------------------------
// Conditions: external, indefinite, strictly read-only (`/states`)
// ---------------------------------------------------------------------------

export interface NetworkCondition {
  readonly status: 'online' | 'offline';
  readonly isOnline: boolean;
}

function subscribeNetwork(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  window.addEventListener('online', onStoreChange);
  window.addEventListener('offline', onStoreChange);
  return () => {
    window.removeEventListener('online', onStoreChange);
    window.removeEventListener('offline', onStoreChange);
  };
}

function getNetworkSnapshot(): boolean {
  if (typeof navigator === 'undefined') {
    return true;
  }
  return navigator.onLine;
}

function getNetworkServerSnapshot(): boolean {
  return true;
}

/**
 * External read-only Condition tracking browser connectivity (`navigator.onLine`).
 * Exposes no setter: consumers may only read this Condition.
 */
export function useNetworkCondition(): NetworkCondition {
  const isOnline = useSyncExternalStore(
    subscribeNetwork,
    getNetworkSnapshot,
    getNetworkServerSnapshot,
  );
  return {
    status: isOnline ? 'online' : 'offline',
    isOnline,
  };
}

export interface DirectionCondition {
  readonly direction: TextDirection;
  readonly isRtl: boolean;
}

function subscribeDirection(onStoreChange: () => void): () => void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
    return () => {};
  }
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.attributeName === 'dir') {
        onStoreChange();
        break;
      }
    }
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['dir'],
  });
  return () => {
    observer.disconnect();
  };
}

function getDirectionSnapshot(fallback: TextDirection): TextDirection {
  if (typeof document === 'undefined') {
    return fallback;
  }
  const dir = document.documentElement.dir;
  if (dir === 'rtl' || dir === 'ltr') {
    return dir;
  }
  return fallback;
}

/**
 * External read-only Condition observing `<html dir="...">` for RTL/LTR layout.
 * Exposes no setter: direction ownership belongs to the document / DirectionProvider.
 */
export function useDirectionCondition(
  fallbackDirection: TextDirection = 'ltr',
): DirectionCondition {
  const direction = useSyncExternalStore(
    subscribeDirection,
    () => getDirectionSnapshot(fallbackDirection),
    () => fallbackDirection,
  );
  return {
    direction,
    isRtl: direction === 'rtl',
  };
}
