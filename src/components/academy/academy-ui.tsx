'use client';

import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Button } from '~/components/ui/button';
import { Icon, type IconName } from './icon';

const courseStatusLabels = { draft: 'Draft', published: 'Published', archived: 'Archived' } as const;
export type CourseStatus = keyof typeof courseStatusLabels;

export function CourseStatusPill({ status }: { status: CourseStatus }) {
  return <span className={`status-pill ${status}`}>{courseStatusLabels[status]}</span>;
}

export function Modal({ title, children, onClose, sheet = false }: { title: string; children: ReactNode; onClose: () => void; sheet?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={sheet ? 'academy-modal academy-sheet' : 'academy-modal'}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="modal-surface">
        <div className="modal-header">
          <h2 id={titleId}>{title}</h2>
          <Button aria-label="Close dialog" variant="ghost" size="icon" onClick={onClose}><Icon name="x" size={18} /></Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Meter({ value, label }: { value: number; label: string }) {
  return <progress className="academy-meter" value={value} max={100} aria-label={label} />;
}

export function EmptyState({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="icon-tile tone-lilac"><Icon name={icon} /></span>
      <h2>{title}</h2>
      {children}
    </div>
  );
}
