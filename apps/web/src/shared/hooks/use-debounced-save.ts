'use client';

import { useEffect, useMemo, useSyncExternalStore } from 'react';

export type SaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

interface SaveSnapshot<Draft> {
  draft: Draft | null;
  status: SaveStatus;
  error: unknown;
}

interface SaveRequest<Draft> {
  draft: Draft;
  write: (draft: Draft, signal: AbortSignal) => Promise<void>;
}

interface ResettableQueue {
  reset: () => void;
}

interface SaveQueue<Draft> extends ResettableQueue {
  getSnapshot: () => SaveSnapshot<Draft>;
  subscribe: (listener: () => void) => () => void;
  schedule: (draft: Draft, write: SaveRequest<Draft>['write']) => void;
  flush: () => Promise<void>;
  discard: () => void;
}

const emptySnapshot = { draft: null, status: 'idle', error: null } as const;
const scopedQueues = new WeakMap<object, Map<string, ResettableQueue>>();
const dirtyQueues = new Set<symbol>();

function blockUnload(event: BeforeUnloadEvent): void {
  event.preventDefault();
  event.returnValue = '';
}

function createQueue<Draft>(
  delay: number,
  retain: () => void,
  release: () => void,
): SaveQueue<Draft> {
  let snapshot: SaveSnapshot<Draft> = emptySnapshot;
  let request: SaveRequest<Draft> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let writing: AbortController | null = null;
  let closed = false;
  const listeners = new Set<() => void>();
  const queueId = Symbol();

  function publish(status: SaveStatus, error: unknown = null): void {
    snapshot = { draft: request?.draft ?? null, status, error };

    if (typeof window !== 'undefined') {
      if (request) {
        dirtyQueues.add(queueId);
        window.addEventListener('beforeunload', blockUnload);
      } else {
        dirtyQueues.delete(queueId);
        if (dirtyQueues.size === 0) {
          window.removeEventListener('beforeunload', blockUnload);
        }
      }
    }

    for (const listener of listeners) {
      listener();
    }

    if (!request && listeners.size === 0) {
      release();
    }
  }

  function clearTimer(): void {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  async function flush(): Promise<void> {
    clearTimer();

    if (writing || !request) {
      return;
    }

    const saving = request;
    writing = new AbortController();
    publish('saving');

    try {
      writing.signal.throwIfAborted();
      await saving.write(saving.draft, writing.signal);

      if (request === saving) {
        request = null;
        publish('saved');
      }
    } catch (error) {
      if (request === saving) {
        publish('error', error);
      }
    } finally {
      writing = null;

      if (request && request !== saving && timer === null) {
        void flush();
      }
    }
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      if (!closed) {
        retain();
      }
      listeners.add(listener);

      return () => {
        listeners.delete(listener);

        if (listeners.size === 0 && !request) {
          release();
        }
      };
    },
    schedule(draft, write) {
      if (closed) {
        return;
      }

      retain();
      request = { draft, write };
      clearTimer();
      timer = setTimeout(() => void flush(), delay);
      publish('pending');
    },
    flush,
    discard() {
      if (writing) {
        return;
      }

      clearTimer();
      request = null;
      publish('idle');
    },
    reset() {
      closed = true;
      clearTimer();
      request = null;
      writing?.abort();
      publish('idle');
    },
  };
}

function getQueue<Draft>(scope: object, key: string, delay: number): SaveQueue<Draft> {
  let queues = scopedQueues.get(scope);

  if (!queues) {
    queues = new Map();
    scopedQueues.set(scope, queues);
  }

  const existing = queues.get(key) as SaveQueue<Draft> | undefined;

  if (existing) {
    return existing;
  }

  const queue = createQueue<Draft>(
    delay,
    () => {
      if (!queues.has(key)) {
        queues.set(key, queue);
      }
    },
    () => {
      if (queues.get(key) === queue) {
        queues.delete(key);
      }
    },
  );
  queues.set(key, queue);
  return queue;
}

/** Drops private drafts when their owning session ends. */
export function clearDebouncedSaves(scope: object): void {
  const queues = scopedQueues.get(scope);
  scopedQueues.delete(scope);

  for (const queue of queues?.values() ?? []) {
    queue.reset();
  }
}

/** Serializes saves by resource and keeps dirty data alive across route changes. */
export function useDebouncedSave<Draft>(scope: object, key: string, delay: number) {
  const queue = useMemo(() => getQueue<Draft>(scope, key, delay), [delay, key, scope]);
  const snapshot = useSyncExternalStore(queue.subscribe, queue.getSnapshot, () => emptySnapshot);

  useEffect(() => {
    return () => {
      if (queue.getSnapshot().status === 'pending') {
        void queue.flush();
      }
    };
  }, [queue]);

  return {
    ...snapshot,
    getSnapshot: queue.getSnapshot,
    schedule: queue.schedule,
    flush: queue.flush,
    discard: queue.discard,
  };
}
