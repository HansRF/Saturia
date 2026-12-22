import { useEffect } from 'react';
import { apiFetch } from './api.ts';

const CHANNEL_NAME = 'saturia-data-sync';

export function broadcastDataChange(workspaceId?: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('saturia:data-change', {
      detail: { workspaceId, changedAt: Date.now() },
    }),
  );
  if ('BroadcastChannel' in window) {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage({ workspaceId, changedAt: Date.now() });
    channel.close();
  }
}

export function useRealtimeRefresh(
  refresh: () => void | Promise<void>,
  workspaceId?: string,
  intervalMs = 3000,
) {
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    let stopped = false;
    let requestRunning = false;
    let lastRevision: string | null = null;
    let initialSyncDone = false;

    const runRefresh = async (force = false) => {
      if (stopped || document.visibilityState !== 'visible' || requestRunning) return;
      requestRunning = true;
      try {
        if (!workspaceId) {
          await refresh();
          return;
        }
        const sync = await apiFetch<{ revision: string }>(
          `/api/workspaces/${workspaceId}/data-version`,
        );
        if (force || !initialSyncDone || sync.revision !== lastRevision) {
          initialSyncDone = true;
          lastRevision = sync.revision;
          await refresh();
        }
      } finally {
        requestRunning = false;
      }
    };

    const runRefreshWithoutWait = (force = false) => {
      void runRefresh(force);
    };

    const handleLocalChange = (event: Event) => {
      const detail = (event as CustomEvent<{ workspaceId?: string }>).detail;
      if (!detail?.workspaceId || !workspaceId || detail.workspaceId === workspaceId) {
        runRefreshWithoutWait(true);
      }
    };

    window.addEventListener('saturia:data-change', handleLocalChange);
    window.addEventListener('focus', handleLocalChange);
    document.addEventListener('visibilitychange', handleLocalChange);

    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        const detail = event.data as { workspaceId?: string } | undefined;
        if (!detail?.workspaceId || !workspaceId || detail.workspaceId === workspaceId) {
          runRefreshWithoutWait(false);
        }
      };
    }

    runRefreshWithoutWait(false);
    const intervalId = window.setInterval(() => runRefreshWithoutWait(false), intervalMs);

    return () => {
      stopped = true;
      window.clearInterval(intervalId);
      window.removeEventListener('saturia:data-change', handleLocalChange);
      window.removeEventListener('focus', runRefreshWithoutWait);
      document.removeEventListener('visibilitychange', runRefreshWithoutWait);
      channel?.close();
    };
  }, [refresh, workspaceId, intervalMs]);
}
