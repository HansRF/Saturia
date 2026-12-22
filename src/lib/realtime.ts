import { useEffect } from 'react';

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

    const runRefresh = () => {
      if (stopped || document.visibilityState !== 'visible' || requestRunning) return;
      requestRunning = true;
      Promise.resolve(refresh()).finally(() => {
        requestRunning = false;
      });
    };

    const handleLocalChange = (event: Event) => {
      const detail = (event as CustomEvent<{ workspaceId?: string }>).detail;
      if (!detail?.workspaceId || !workspaceId || detail.workspaceId === workspaceId) {
        runRefresh();
      }
    };

    window.addEventListener('saturia:data-change', handleLocalChange);
    window.addEventListener('focus', runRefresh);
    document.addEventListener('visibilitychange', runRefresh);

    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        const detail = event.data as { workspaceId?: string } | undefined;
        if (!detail?.workspaceId || !workspaceId || detail.workspaceId === workspaceId) {
          runRefresh();
        }
      };
    }

    const intervalId = window.setInterval(runRefresh, intervalMs);

    return () => {
      stopped = true;
      window.clearInterval(intervalId);
      window.removeEventListener('saturia:data-change', handleLocalChange);
      window.removeEventListener('focus', runRefresh);
      document.removeEventListener('visibilitychange', runRefresh);
      channel?.close();
    };
  }, [refresh, workspaceId, intervalMs]);
}
