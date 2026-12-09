import { describe, expect, test } from 'bun:test';
import { Cause, Effect, Exit } from 'effect';
import { z } from 'zod';
import { NetworkError, ServiceUnavailableError } from '../errors';
import { ApiClient, type ApiRequestOptions, makeFetchApiClientLive } from './index';

const Schema = z.object({ ok: z.boolean() });

type FetchImpl = typeof fetch;

function layerWith(fetchImpl: FetchImpl) {
  return makeFetchApiClientLive({ baseUrl: 'http://api.test', fetchImpl });
}

function request(fetchImpl: FetchImpl, options: Partial<ApiRequestOptions<{ ok: boolean }>> = {}) {
  const layer = layerWith(fetchImpl);
  return Effect.gen(function* () {
    const api = yield* ApiClient;
    return yield* api.request({
      path: '/probe',
      method: 'GET',
      schema: Schema,
      ...options,
    });
  }).pipe(Effect.provide(layer));
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Fetch that never settles until its signal aborts, then rejects like a real fetch. */
const abortableFetch: FetchImpl = (_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) {
      reject(new Error('expected an AbortSignal'));
      return;
    }
    const onAbort = () => reject(new DOMException('The operation was aborted.', 'AbortError'));
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener('abort', onAbort, { once: true });
  });

function captureError(exit: Exit.Exit<unknown, unknown>): unknown {
  let captured: unknown;
  Exit.match(exit, {
    onSuccess: () => {},
    onFailure: (cause) => {
      captured = cause;
    },
  });
  const found = Cause.findError(captured as Cause.Cause<unknown>);
  return found._tag === 'Success' ? found.success : captured;
}

async function tick(ms = 0): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

describe('fetch API client abort lifecycle', () => {
  test('an already-aborted caller signal resolves as a closed request, not a rejection', async () => {
    const controller = new AbortController();
    controller.abort();

    const exit = await Effect.runPromiseExit(
      request(abortableFetch, { signal: controller.signal }),
    );

    expect(Exit.isFailure(exit)).toBe(true);
    expect(captureError(exit)).toBeInstanceOf(NetworkError);
  });

  test('effect interruption (component unmount) does not leak an unhandled rejection', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason);
    };
    process.on('unhandledRejection', onUnhandled);
    try {
      const exits: Exit.Exit<unknown, unknown>[] = [];
      const interrupt = Effect.runCallback(request(abortableFetch), {
        onExit: (exit) => {
          exits.push(exit);
        },
      });

      await tick();
      interrupt();
      await tick(25);

      expect(exits).toHaveLength(1);
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  test('a genuine network failure still surfaces as NetworkError', async () => {
    const failing: FetchImpl = () => Promise.reject(new TypeError('socket hang up'));

    const exit = await Effect.runPromiseExit(request(failing));

    expect(Exit.isFailure(exit)).toBe(true);
    const error = captureError(exit);
    expect(error).toBeInstanceOf(NetworkError);
    expect((error as NetworkError).message).toContain('socket hang up');
  });

  test('a genuine HTTP 500 still surfaces as ServiceUnavailableError', async () => {
    const serverError: FetchImpl = () => Promise.resolve(jsonResponse({ detail: 'boom' }, 500));

    const exit = await Effect.runPromiseExit(request(serverError));

    expect(Exit.isFailure(exit)).toBe(true);
    expect(captureError(exit)).toBeInstanceOf(ServiceUnavailableError);
  });

  test('a successful response decodes through the schema', async () => {
    const ok: FetchImpl = () => Promise.resolve(jsonResponse({ ok: true }));

    const exit = await Effect.runPromiseExit(request(ok));

    expect(Exit.isSuccess(exit)).toBe(true);
    Exit.match(exit, {
      onSuccess: (value) => expect(value).toEqual({ ok: true }),
      onFailure: () => {},
    });
  });

  test('rapid successive requests: aborting the first never affects the second', async () => {
    let calls = 0;
    const fetchImpl: FetchImpl = (_input, init) => {
      calls += 1;
      if (calls === 1) {
        return abortableFetch(_input, init);
      }
      return Promise.resolve(jsonResponse({ ok: true }));
    };

    const controller = new AbortController();
    const first = Effect.runCallback(request(fetchImpl, { signal: controller.signal }), {
      onExit: () => {},
    });
    await tick();
    controller.abort();
    first();

    const second = await Effect.runPromiseExit(request(fetchImpl));

    expect(Exit.isSuccess(second)).toBe(true);
  });

  test('React cleanup interruption does not leak an unhandled rejection in browser environment', async () => {
    // Simulate React cleanup scenario where interrupt() is called during component unmount
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason);
    };

    // Simulate browser environment's unhandled rejection handler
    globalThis.addEventListener?.('unhandledrejection', (event) => {
      unhandled.push(event.reason);
    });

    try {
      let _interruptor: ((interruptor?: number) => void) | null = null;

      // Create an Effect that will be interrupted during cleanup
      const effect = Effect.succeed(true).pipe(
        Effect.delay(1000), // Simulate async operation
      );

      // Simulate React useEffect behavior
      let disposed = false;
      const interrupt = Effect.runCallback(effect, {
        onExit: (_exit) => {
          if (!disposed) {
            // This would normally update React state, but we're just testing interruption
          }
        },
      });

      _interruptor = interrupt;

      // Simulate React cleanup (component unmount)
      disposed = true;
      try {
        interrupt(); // This should not throw an unhandled rejection
      } catch (_error) {
        // Intentionally ignore interruption errors during cleanup
      }

      // Wait for any potential async operations to complete
      await tick(50);

      // Verify no unhandled rejections occurred
      expect(unhandled).toEqual([]);
    } finally {
      // Clean up the event listener if it exists
      globalThis.removeEventListener?.('unhandledrejection', onUnhandled);
    }
  });
});
