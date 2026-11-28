import React, { ReactNode, useEffect, useId, useRef } from 'react';
import { paths } from './icons';

export function Icon({ name, size = 24 }: { name: keyof typeof paths; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: paths[name] }} />;
}

export function Title({ icon, children }: { icon: keyof typeof paths; children: ReactNode }) {
  return <div className="card-title"><Icon name={icon} /><span>{children}</span></div>;
}

export function Tabs({ labels, selected, onSelect, disabled }: { labels: string[]; selected: number; onSelect: (index: number) => void; disabled?: boolean }) {
  return <div className="tabs">{labels.map((label, index) => (
    <button key={label} className={index === selected ? 'active' : ''} aria-pressed={index === selected}
      disabled={disabled} onClick={() => onSelect(index)}>{label}</button>
  ))}</div>;
}

export function Meter({ percent, color }: { percent: number; color?: string }) {
  return <div className="bar"><i style={{ width: Math.max(0, Math.min(percent, 100)) + '%', background: color }} /></div>;
}

export function Check({ done }: { done: boolean }) {
  return <span className="checkcircle">{done && <Icon name="check" size={16} />}</span>;
}

export function FormDialog({ title, children, onClose, onSave, saving, submitDisabled, submitLabel = 'Kaydet' }: {
  title: string; children: ReactNode; onClose: () => void; onSave: (data: FormData) => Promise<boolean>; saving: boolean; submitDisabled?: boolean; submitLabel?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className="dialog" aria-labelledby={titleId} onCancel={onClose}>
    <div className="row between"><h2 id={titleId}>{title}</h2><button onClick={onClose} aria-label="Kapat">×</button></div>
    <form onSubmit={async event => {
      event.preventDefault();
      if (saving || submitDisabled) return;
      if (await onSave(new FormData(event.currentTarget))) onClose();
    }}>
      {children}
      <button className="primary" disabled={saving || submitDisabled}>{saving ? 'Kaydediliyor…' : submitLabel}</button>
    </form>
  </dialog>;
}

export function Field({ label, name, value, text, optional, max, step = 1 }: {
  label: string; name: string; value?: string | number; text?: boolean; optional?: boolean; max?: number; step?: number;
}) {
  return <label>{label}<input name={name} defaultValue={value} type={text ? 'text' : 'number'}
    required={!optional} min={text ? undefined : 0} max={max} step={step} maxLength={text ? 100 : undefined} /></label>;
}
