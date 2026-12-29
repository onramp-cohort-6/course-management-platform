'use client';

import { useEffect, useRef, useState, useTransition, type PointerEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import type { Module } from '~/modules/course-content/course-content.dto';
import { toast } from '~/components/ui/toaster';
import { useTRPC } from '~/trpc/react';

type Item = { index: number; id: string; title: string; parent: string | null };
type Drop = { parent: string | null; index: number; anchor: string; after: boolean };
type Drag = { item: Item; x: number; y: number; drop?: Drop };

function locate(item: Item, x: number, y: number): Drop | undefined {
  const hit = document.elementFromPoint(x, y);
  const group = hit?.closest<HTMLElement>('[data-module]');
  if (!group) return;
  const moduleId = group.dataset.module!;
  const row = item.parent === null ? group : hit?.closest<HTMLElement>('[data-lesson]');
  if (!row) {
    // The module header and the space below the last lesson accept drops too.
    const count = group.querySelectorAll('[data-lesson]').length;
    const first = group.querySelector('[data-lesson]');
    const after = !first || y > first.getBoundingClientRect().top;
    return { parent: moduleId, index: after ? count : 0, anchor: moduleId, after };
  }
  const parent = item.parent === null ? null : moduleId;
  const anchor = row.dataset.lesson ?? moduleId;
  const rect = row.getBoundingClientRect();
  const after = parent === item.parent
    ? Number(row.dataset.index) > item.index
    : y >= rect.top + rect.height / 2;
  return { parent, index: Number(row.dataset.index) + Number(after), anchor, after };
}

export function useOutlineSort(tenantId: string, courseId: string, modules: Module[]) {
  const trpc = useTRPC();
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [drag, setDrag] = useState<Drag>();
  const [announcement, announce] = useState('');
  const origin = useRef<{ x: number; y: number } | null>(null);
  const move = useMutation(trpc.courseContent.move.mutationOptions({
    onError: error => toast.error(error.data?.code === 'CONFLICT' ? error.message : 'Could not save the order. Try again.'),
    onSettled: () => startRefresh(() => router.refresh()),
  }));
  const saving = move.isPending || refreshing;

  useEffect(() => {
    if (!drag) return;
    function cancel(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        origin.current = null;
        setDrag(undefined);
      }
    }
    window.addEventListener('keydown', cancel);
    const { item, x, y } = drag;
    const speed = y < 56 ? -14 : y > window.innerHeight - 56 ? 14 : 0;
    const timer = speed ? window.setInterval(() => {
      window.scrollBy(0, speed);
      setDrag({ item, x, y, drop: locate(item, x, y) });
    }, 32) : undefined;
    return () => {
      window.removeEventListener('keydown', cancel);
      window.clearInterval(timer);
    };
  }, [drag]);

  function list(parent: string | null) {
    return parent === null ? modules : modules.find(m => m.id === parent)!.lessons;
  }

  function save(item: Item, to: string | null, index: number) {
    if (saving) return;
    const from = item.parent;
    const sourceOrder = list(from).map(row => row.id);
    const destinationOrder = from === to ? undefined : list(to).map(row => row.id);
    if (index < 0 || index > (destinationOrder?.length ?? sourceOrder.length - 1)) return;
    if (from === to && index === sourceOrder.indexOf(item.id)) return;
    move.mutate({ tenantId, courseId, itemId: item.id, from, to, index, sourceOrder, destinationOrder }, {
      onSuccess: () => announce(item.title + ' moved to position ' + (index + 1) + '.'),
    });
  }

  function handle(item: Item, disabled: boolean) {
    const label = 'Move ' + (item.parent === null ? 'module ' : 'lesson ') + item.title;
    return (
      <button type="button" aria-label={label} title="Drag or use the up and down arrow keys"
        aria-describedby="outline-instructions" disabled={disabled} aria-disabled={saving}
        className="grid h-9 w-7 shrink-0 touch-none cursor-grab place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-primary focus-visible:outline-primary active:cursor-grabbing"
        onKeyDown={event => {
          if (!['ArrowUp', 'ArrowDown'].includes(event.key) || saving) return;
          event.preventDefault();
          const step = event.key === 'ArrowUp' ? -1 : 1;
          if (event.ctrlKey && item.parent !== null) {
            const target = modules[modules.findIndex(m => m.id === item.parent) + step];
            if (target) save(item, target.id, step > 0 ? 0 : target.lessons.length);
          } else {
            save(item, item.parent, item.index + step);
          }
        }}
        onPointerDown={event => {
          if (event.button !== 0 || !event.isPrimary || saving) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          origin.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={(event: PointerEvent<HTMLButtonElement>) => {
          if (!origin.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const { clientX: x, clientY: y } = event;
          if (!drag && Math.hypot(x - origin.current.x, y - origin.current.y) < 4) return;
          setDrag({ item, x, y, drop: locate(item, x, y) });
        }}
        onLostPointerCapture={() => { origin.current = null; setDrag(undefined); }}
        onPointerUp={event => {
          if (!drag || !origin.current) return;
          const drop = locate(item, event.clientX, event.clientY);
          origin.current = null;
          setDrag(undefined);
          if (!drop || drop.anchor === item.id) return;
          const shift = item.parent === drop.parent && item.index < drop.index ? 1 : 0;
          save(item, drop.parent, drop.index - shift);
        }}>
        <svg width="16" height="20" viewBox="0 0 16 20" fill="currentColor" aria-hidden="true">
          <path d="M4 3h3v3H4zm5 0h3v3H9zM4 9h3v3H4zm5 0h3v3H9zM4 15h3v3H4zm5 0h3v3H9z" />
        </svg>
      </button>
    );
  }

  function rowProps(id: string, index: number) {
    const drop = drag?.drop;
    const marker = drop?.anchor === id && drag?.item.id !== id;
    return {
      'data-index': index,
      style: {
        opacity: drag?.item.id === id ? 0.45 : undefined,
        boxShadow: marker ? '0 ' + (drop.after ? 3 : -3) + 'px 0 hsl(var(--primary))' : undefined,
      },
    };
  }

  const feedback = <>
    <span className="sr-only" aria-live="polite">{announcement}</span>
    {drag && <span aria-hidden className="pointer-events-none fixed z-50 max-w-60 truncate rounded-lg bg-primary px-3 py-2 text-sm text-white shadow-lg"
      style={{ left: Math.min(drag.x + 12, window.innerWidth - 250), top: drag.y + 10 }}>{drag.item.title}</span>}
  </>;
  return { handle, rowProps, feedback, saving };
}
