import React, { useState } from 'react';
import { HistoryEvent, PRCalcResult } from '../../types';
import { Day, FitnessStore, posturePlan, toggleItem, workoutPlan } from './data';
import { measurements, ProgressChart } from './Progress';
import { Check, Icon, Meter, Tabs, Title } from './ui';

const emptyWorkout = { active: false, completed: false, exercises: [] as number[] };

export function WorkoutHero({ start, open, day, home, disabled }: {
  start: () => void; open?: () => void; day: Day; home?: boolean; disabled?: boolean;
}) {
  const { active, completed } = day.workout ?? emptyWorkout;
  return <article className={`card hero${home ? '' : ' workoutbanner'}`}>
    {home && <div className="row between"><Title icon="dumbbell">Bugünün Antrenmanı</Title>
      <button className="round hero-more" aria-label="Antrenman detayları" onClick={open}><Icon name="more" size={20} /></button>
    </div>}
    {home ? <h2>Push Day</h2> : <h1>Push Day</h1>}
    <p className="muted">Göğüs • Omuz • Triceps</p>
    <div className="pills">
      <span className="pill"><Icon name="clock" size={19} /> ~75 dk</span>
      <span className="pill"><Icon name="layers" size={19} /> {workoutPlan.length} hareket</span>
    </div>
    <button className="primary" onClick={start} disabled={disabled}>
      <Icon name={completed || (active && !home) ? 'check' : 'play'} size={19} />
      {completed ? 'Antrenman Tamamlandı' : active ? home ? 'Antrenmana Devam Et' : 'Antrenmanı Bitir' : home ? 'Antrenmana Başla' : 'Antrenmanı Başlat'}
      {home && <span className="arrowbubble"><Icon name="chevron" size={22} /></span>}
    </button>
  </article>;
}

export function changeWorkout(store: FitnessStore, key: string, action: 'start' | 'finish' | number) {
  return store.updateDay(key, day => {
    const workout = day.workout ?? emptyWorkout;
    if (workout.completed) return day;
    if (action === 'start') return { ...day, workout: { ...workout, active: true } };
    if (action === 'finish') return { ...day, workout: { ...workout, active: false, completed: true } };
    return { ...day, workout: { ...workout, exercises: toggleItem(workout.exercises, action) } };
  });
}

export function Workout({ store, date, history, lastPr, onBack, onTools }: {
  store: FitnessStore; date: string; history: HistoryEvent[]; lastPr?: PRCalcResult; onBack: () => void; onTools: () => void;
}) {
  const [tab, setTab] = useState(0);
  const day = store.data.days?.[date] ?? {};
  const workout = day.workout ?? emptyWorkout;
  const completed = Object.entries(store.data.days ?? {}).filter(([, entry]) => entry.workout?.completed)
    .sort(([a], [b]) => b.localeCompare(a));
  return <section className="page workout-page">
    <div className="sectionhead">
      <button className="round mobileonly" aria-label="Ana Sayfa" onClick={onBack}><Icon name="back" /></button>
      <h1>Antrenman</h1><button className="round" aria-label="1RM hesaplayıcı" onClick={onTools}><Icon name="more" /></button>
    </div>
    <div className="work-tabs"><Tabs labels={['Program', 'Geçmiş', 'İstatistik']} selected={tab} onSelect={setTab} /></div>
    {tab === 0 && <div className="pagegrid">
      <div className="stack">
        <WorkoutHero day={day} start={() => changeWorkout(store, date, workout.active ? 'finish' : 'start')}
          disabled={store.saving || workout.completed} />
        {workoutPlan.map(([name, routine, image], index) => {
          const done = workout.exercises.includes(index);
          return <button className={`exercise${done ? ' done' : ''}`} key={name} aria-pressed={done}
            disabled={store.saving || workout.completed} onClick={() => changeWorkout(store, date, index)}>
            {image === undefined ? <span className="exercise-symbol"><Icon name="dumbbell" /></span> : <img src={`/fitness/exercise-${image}.webp`} alt="" />}
            <div className="grow"><h3>{name}</h3><small>{routine}</small></div><Check done={done} />
          </button>;
        })}
      </div>
      <aside className="card workout-aside"><Title icon="chart">Bugünkü ilerleme</Title>
        <p className="muted">{workout.exercises.length} / {workoutPlan.length} hareket</p>
        <Meter percent={workout.exercises.length / workoutPlan.length * 100} />
      </aside>
    </div>}
    {tab === 1 && <article className="card"><Title icon="clock">Antrenman geçmişi</Title>
      {!history.length && !completed.length && <p className="empty">Henüz antrenman kaydı yok.</p>}
      {[
        ...history.map(event => ({ id: event.id, date: event.date, title: event.title, details: event.details })),
        ...completed.map(([day, entry]) => ({ id: day, date: day, title: 'Push Day', details: `${entry.workout!.exercises.length} / ${workoutPlan.length} hareket` })),
      ].sort((a, b) => b.date.localeCompare(a.date)).map(event => (
        <div className="logrow" key={event.id}><span>{event.title} · {event.date}</span><b>{event.details}</b></div>
      ))}
    </article>}
    {tab === 2 && <div className="stack"><article className="card">
      <Title icon="dumbbell">1RM</Title><div className="value">{lastPr?.oneRepMax ?? '—'} <span className="unit">kg</span></div>
    </article><ProgressChart entries={measurements(store.data.days)} /></div>}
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
