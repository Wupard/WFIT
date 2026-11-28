import React, { useState } from 'react';
import { clearedWorkoutHistory, FitnessStore, posturePlan, toggleItem } from './data';
import { measurements, ProgressChart } from './Progress';
import { Check, Field, FormDialog, Icon, Meter, Tabs, Title } from './ui';
import type { Day } from './data';
import { LiftHistory, ProgramLog, WorkoutProgram } from './WorkoutProgram';
import { planDayIndex } from './workoutPlan';

export function Workout({ store, date, onBack }: {
  store: FitnessStore; date: string; onBack: () => void;
}) {
  const [tab, setTab] = useState(0);
  const [editing, setEditing] = useState(false);
  const [planDay, setPlanDay] = useState(() => planDayIndex(date));
  const [logging, setLogging] = useState(false);
  const [clearing, setClearing] = useState(false);
  const completed = Object.entries(store.data.days ?? {}).flatMap(([day, entry]) => [
    ...(entry.workouts ?? []).map(workout => ({
      id: workout.id, title: workout.name, date: day, details: workout.minutes ? `${workout.minutes} dk` : '',
    })),
    ...(entry.workout?.completed ? [{ id: day, title: 'Antrenman', date: day, details: '' }] : []),
  ]);
  const history = [...completed, ...(store.account.historyLog ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  return <section className="page workout-page">
    <div className="sectionhead">
      <button className="round mobileonly" aria-label="Ana Sayfa" onClick={onBack}><Icon name="back" /></button>
      <h1>Antrenman</h1>
      <button className="round" aria-label="Antrenman ekle" onClick={() => setEditing(true)}><Icon name="plus" /></button>
    </div>
    <div className="work-tabs"><Tabs labels={['Program', 'Geçmiş', 'İstatistik']} selected={tab} onSelect={setTab} /></div>
    {tab === 0 && <WorkoutProgram selected={planDay} onSelect={setPlanDay} date={date} saving={store.saving}
      onStart={() => setLogging(true)} />}
    {tab === 1 && <div className="stack"><LiftHistory days={store.data.days} date={date} /><article className="card">
      <div className="row between workout-history-head">
        <Title icon="clock">Antrenman geçmişi</Title>
        {history.length > 0 && <button type="button" className="secondary danger-action" disabled={store.saving}
          onClick={() => setClearing(true)}>Geçmişi temizle</button>}
      </div>
      {!history.length && <p className="empty">Henüz antrenman kaydı yok.</p>}
      {history.map(event => <div className="logrow" key={event.id}>
        <span>{event.title} · {event.date}</span>{event.details && <b>{event.details}</b>}
      </div>)}
    </article></div>}
    {tab === 2 && <div className="stack"><article className="card">
      <Title icon="dumbbell">1RM</Title><div className="value">{store.account.lastPr?.oneRepMax ?? '—'} <span className="unit">kg</span></div>
    </article><ProgressChart entries={measurements(store.data.days)} /></div>}
    {clearing && <FormDialog title="Antrenman geçmişi temizlensin mi?" submitLabel="Geçmişi sil"
      onClose={() => setClearing(false)} saving={store.saving} onSave={() => store.updateAccount(clearedWorkoutHistory)}>
      <p>Antrenman ve kaldırış kayıtları hesabından kalıcı olarak silinecek.</p>
      {store.error && <p role="alert">{store.error}</p>}
    </FormDialog>}
    {logging && <ProgramLog store={store} date={date} selected={planDay} onClose={() => setLogging(false)} onSaved={() => setTab(1)} />}
    {editing && <FormDialog title="Antrenman ekle" saving={store.saving} onClose={() => setEditing(false)} onSave={async form => {
      const name = String(form.get('name')).trim();
      if (!name) return false;
      const minutes = Number(form.get('minutes'));
      const id = crypto.randomUUID();
      const saved = await store.updateDay(String(form.get('date')), previous => ({
        ...previous, workouts: [...previous.workouts ?? [], { id, name, ...(minutes ? { minutes } : {}) }],
      }));
      if (saved) setTab(1);
      return saved;
    }}>
      <Field label="Antrenman adı" name="name" text />
      <label>Tarih<input name="date" type="date" defaultValue={date} max={date} required /></label>
      <Field label="Süre (dakika)" name="minutes" optional max={1440} />
      {store.error && <p role="alert">{store.error}</p>}
    </FormDialog>}
  </section>;
}

export function PostureSummary({ day, open }: { day: Day; open?: () => void }) {
  const count = day.posture?.length ?? 0;
  const percent = Math.round(count / posturePlan.length * 100);
  return <article className="card posture">
    <div className="row between"><Title icon="person">Postür</Title>
      {open && <button className="round" aria-label="Postür rutinini aç" onClick={open}><Icon name="chevron" size={20} /></button>}
    </div>
    <h2>Postür Rutini</h2><p className="muted">{count} / {posturePlan.length} hareket tamamlandı</p>
    <div className="row"><Meter percent={percent} /><b>%{percent}</b></div>
  </article>;
}

export function Posture({ store, date }: { store: FitnessStore; date: string }) {
  const day = store.data.days?.[date] ?? {};
  return <section className="page"><div className="sectionhead"><h1>Postür</h1></div>
    <div className="pagegrid"><div className="stack posturelist">
      <PostureSummary day={day} />
      {posturePlan.map(([name, routine], index) => {
        const done = !!day.posture?.includes(index);
        return <button key={name} className={`exercise${done ? ' done' : ''}`} aria-pressed={done} disabled={store.saving}
          onClick={() => store.updateDay(date, previous => ({ ...previous, posture: toggleItem(previous.posture ?? [], index) }))}>
          <Icon name="person" size={34} /><div className="grow"><h3>{name}</h3><small>{routine}</small></div><Check done={done} />
        </button>;
      })}
      <button className="secondary" disabled={!day.posture?.length || store.saving}
        onClick={() => store.updateDay(date, previous => ({ ...previous, posture: [] }))}>Rutini sıfırla</button>
    </div></div>
  </section>;
}
