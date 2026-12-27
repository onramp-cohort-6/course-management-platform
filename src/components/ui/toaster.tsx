'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '~/components/academy/icon';

const styles = {
  success: { color: 'text-emerald-700', icon: 'checkCircle' },
  error: { color: 'text-red-700', icon: 'alertCircle' },
  info: { color: 'text-blue-700', icon: 'message' },
} as const;

type Notice = {
  id: number;
  type: keyof typeof styles;
  message: string;
  dialog: HTMLDialogElement | null;
};

let nextId = 0;
function notify(type: Notice['type'], message: string) {
  const dialog = document.querySelector<HTMLDialogElement>('dialog:modal');
  window.dispatchEvent(new CustomEvent<Notice>('workspace-toast', {
    detail: { id: ++nextId, type, message, dialog },
  }));
}

export const toast = {
  success: (message: string) => notify('success', message),
  error: (message: string) => notify('error', message),
  info: (message: string) => notify('info', message),
};

export function Toaster() {
  const [notices, setNotices] = useState<Notice[]>([]);
  useEffect(() => {
    function show(event: Event) {
      const notice = (event as CustomEvent<Notice>).detail;
      setNotices(current => [...current.filter(item => item.dialog === notice.dialog).slice(-2), notice]);
    }
    window.addEventListener('workspace-toast', show);
    return () => window.removeEventListener('workspace-toast', show);
  }, []);

  const dismiss = useCallback((id: number) => {
    setNotices(current => current.filter(item => item.id !== id));
  }, []);
  const dialog = notices.at(-1)?.dialog;
  if (!notices.length) return null;
  const stack = (
    <div className="pointer-events-none fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[100] grid w-[calc(100%-2rem)] max-w-sm gap-2">
      {notices.map(notice => <Toast key={notice.id} notice={notice} dismiss={dismiss} />)}
    </div>
  );
  return dialog ? createPortal(stack, dialog) : stack;
}

function Toast({ notice, dismiss }: { notice: Notice; dismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const { color, icon } = styles[notice.type];
  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => dismiss(notice.id), notice.type === 'error' ? 8000 : 5000);
    return () => window.clearTimeout(timer);
  }, [paused, dismiss, notice.id, notice.type]);

  return (
    <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-border bg-white px-4 py-3 text-sm shadow-lg"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <Icon name={icon} className={color + ' shrink-0'} />
      <p className="min-w-0 flex-1 break-words" role={notice.type === 'error' ? 'alert' : 'status'}>
        {notice.message}
      </p>
      <button className="muted shrink-0 rounded-md px-2 py-1 text-xs font-medium hover:bg-muted hover:text-foreground" aria-label="Dismiss notification" type="button" onClick={() => dismiss(notice.id)}>
        {notice.type === 'error' ? 'Dismiss' : <Icon name="x" size={18} />}
      </button>
    </div>
  );
}
