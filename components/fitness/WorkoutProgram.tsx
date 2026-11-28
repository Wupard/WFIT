import React, { useState } from 'react';
import { dateLabel, FitnessStore, Lift, LiftSet, WorkoutEntry } from './data';
import { Field, FormDialog, Icon, Title } from './ui';
import { dateFilter, planDayIndex, planGroups, PlannedExercise, weeklyPlan } from './workoutPlan';

type SetDraft = { kg: string; count: string };
type ExerciseDraft = { name: string; rows: SetDraft[]; overrides: Set<string> };

function exerciseDraft(exercise: PlannedExercise, name = exercise.options[0]): ExerciseDraft {
  return { name, rows: Array.from({ length: exercise.sets }, () => ({ kg: '', count: '' })), overrides: new Set() };
}

function updateSet(draft: ExerciseDraft, index: number, field: keyof SetDraft, value: string): ExerciseDraft {
  const overrides = new Set(draft.overrides);
  if (index > 0) overrides.add(`${index}-${field}`);
  const rows = draft.rows.map((row, rowIndex) =>
    rowIndex === index || (index === 0 && !overrides.has(`${rowIndex}-${field}`))
      ? { ...row, [field]: value } : row,
  );
  return { ...draft, rows, overrides };
}

export function WorkoutProgram({ selected, onSelect, date, onStart, saving }: {
  selected: number; onSelect: (index: number) => void; date: string; onStart: () => void; saving: boolean;
}) {
  const program = weeklyPlan[selected];
  return <div className="stack">
    <div className="week-picker" aria-label="Program günü">{weeklyPlan.map(({ day, name }, index) =>
      <button key={day} type="button" aria-pressed={index === selected} onClick={() => onSelect(index)}>
        <span>{day}</span><small>{index === planDayIndex(date) ? 'Bugün' : name.split(' (')[0]}</small>
      </button>,
    )}</div>
    <article className="card stack">
      <div className="row between program-heading">
        <div><p className="muted">{program.day}</p><h2>{program.name}</h2></div>
        {!!program.exercises.length && <button className="primary" disabled={saving} onClick={onStart}>
          <Icon name="plus" size={20} /> Setleri kaydet
        </button>}
      </div>
      {program.exercises.length ? <ul className="program-list">{program.exercises.map(exercise =>
        <li key={exercise.options[0]}>
          <div><small>{exercise.group}</small><strong>{exercise.options.join(' veya ')}</strong></div>
          <span>{exercise.target ? `${exercise.sets} × ${exercise.target}` : `${exercise.sets} set`}</span>
        </li>,
      )}</ul> : <p className="empty">Bu gün için antrenman planlanmadı.</p>}
    </article>
  </div>;
}

export function ProgramLog({ store, date, selected, onClose, onSaved }: {
  store: FitnessStore; date: string; selected: number; onClose: () => void; onSaved: () => void;
}) {
  const program = weeklyPlan[selected];
  const [drafts, setDrafts] = useState(() => program.exercises.map(exercise => exerciseDraft(exercise)));
  const [error, setError] = useState('');
  const changeDraft = (index: number, change: (draft: ExerciseDraft) => ExerciseDraft) => {
    setError('');
    setDrafts(previous => previous.map((draft, i) => i === index ? change(draft) : draft));
  };

  return <FormDialog title={program.name} saving={store.saving} onClose={onClose} onSave={async form => {
    const lifts: Lift[] = [];
    for (const [index, draft] of drafts.entries()) {
      const timed = draft.name === program.exercises[index].timedOption;
      const sets: LiftSet[] = [];
      for (const [setIndex, row] of draft.rows.entries()) {
        if (row.kg === '' && row.count === '') continue;
        const count = Number(row.count);
        const kg = row.kg === '' ? {} : { kg: Number(row.kg) };
        if (!Number.isInteger(count) || count < 1) {
          setError(`${draft.name} · ${setIndex + 1}. set için ${timed ? 'süre' : 'tekrar sayısı'} gir.`);
          return false;
        }
        sets.push({ number: setIndex + 1, ...kg, ...(timed ? { seconds: count } : { reps: count }) });
      }
      if (sets.length) lifts.push({ name: draft.name, group: program.exercises[index].group, sets });
    }
    if (!lifts.length) {
      setError('Kaydetmek için en az bir set gir.');
      return false;
    }
    const minutes = Number(form.get('minutes'));
    const workout: WorkoutEntry = { id: crypto.randomUUID(), name: program.name, lifts, ...(minutes ? { minutes } : {}) };
    const saved = await store.updateDay(String(form.get('date')), day => ({
      ...day, workouts: [...day.workouts ?? [], workout],
    }));
    if (saved) onSaved();
    return saved;
  }}>
    <div className="filter-grid">
      <label>Tarih<input name="date" type="date" defaultValue={date} max={date} required /></label>
      <Field label="Süre (dakika)" name="minutes" optional max={1440} />
    </div>
    <p className="muted">İlk setin değerleri diğer setleri doldurur. Düzenlediğin alanlar korunur. Ağırlıksız hareketlerde kg alanını boş bırakabilirsin.</p>
    {program.exercises.map((exercise, index) => {
      const draft = drafts[index];
      const countLabel = draft.name === exercise.timedOption ? 'Süre (sn)' : 'Tekrar';
      return <fieldset className="set-editor" key={exercise.options[0]}>
        <legend>{draft.name}</legend>
        <p className="muted">{exercise.group} · {exercise.target ? `${exercise.sets} × ${exercise.target}` : `${exercise.sets} set`}</p>
        {exercise.options.length > 1 && <label>Hareket
          <select value={draft.name} onChange={event => {
            const name = event.currentTarget.value;
            changeDraft(index, previous => {
              const changesUnit = (name === exercise.timedOption) !== (previous.name === exercise.timedOption);
              if (!changesUnit) return { ...previous, name };
              return {
                name,
                rows: previous.rows.map(row => ({ ...row, count: '' })),
                overrides: new Set([...previous.overrides].filter(key => key.endsWith('-kg'))),
              };
            });
          }}>
            {exercise.options.map(name => <option key={name}>{name}</option>)}
          </select>
        </label>}
        <div className="set-row set-labels" aria-hidden="true"><span>Set</span><span>Ağırlık (kg)</span><span>{countLabel}</span></div>
        {draft.rows.map((row, setIndex) => <div key={setIndex} className="set-row">
          <span>{setIndex + 1}. set</span>
          <input type="number" min={0} step="any" inputMode="decimal" value={row.kg}
            aria-label={`${draft.name}, ${setIndex + 1}. set, ağırlık (kg)`}
            onChange={event => changeDraft(index, previous => updateSet(previous, setIndex, 'kg', event.target.value))} />
          <input type="number" min={1} step={1} inputMode="numeric" value={row.count}
            aria-label={`${draft.name}, ${setIndex + 1}. set, ${countLabel}`}
            onChange={event => changeDraft(index, previous => updateSet(previous, setIndex, 'count', event.target.value))} />
        </div>)}
      </fieldset>;
    })}
    {(error || store.error) && <p role="alert">{error || store.error}</p>}
  </FormDialog>;
}

export function LiftHistory({ days, date }: { days: FitnessStore['data']['days']; date: string }) {
  const [group, setGroup] = useState('');
  const [movement, setMovement] = useState('');
  const [period, setPeriod] = useState('all');
  const [exact, setExact] = useState(date);
  const sessions = Object.entries(days ?? {}).flatMap(([date, day]) => (day.workouts ?? []).flatMap(workout =>
    (workout.lifts ?? []).map((lift, index) => ({ lift, date, workout, key: `${workout.id}-${index}` })),
  ));
  const groups = [...new Set([...planGroups, ...sessions.map(({ lift }) => lift.group)])];
  const exercises = [...new Set([
    ...weeklyPlan.flatMap(day => day.exercises.filter(exercise => exercise.group === group).flatMap(exercise => exercise.options)),
    ...sessions.filter(({ lift }) => lift.group === group).map(({ lift }) => lift.name),
  ])].sort((a, b) => a.localeCompare(b, 'tr'));
  const inPeriod = dateFilter(date, period, exact);
  const results = sessions.filter(session => session.lift.group === group &&
    (!movement || session.lift.name === movement) && inPeriod(session.date)).sort((a, b) => b.date.localeCompare(a.date));
  return <article className="card stack lift-history">
    <Title icon="dumbbell">Kaldırış geçmişi</Title>
    <div className="filter-grid">
      <label>Kas grubu<select value={group} onChange={event => { setGroup(event.target.value); setMovement(''); }}>
        <option value="">Kas grubu seç</option>
        {groups.map(name => <option key={name}>{name}</option>)}
      </select></label>
      <label>Hareket<select value={movement} disabled={!group} onChange={event => setMovement(event.target.value)}>
        <option value="">Tüm hareketler</option>
        {exercises.map(name => <option key={name}>{name}</option>)}
      </select></label>
      <label>Tarih aralığı<select value={period} onChange={event => setPeriod(event.target.value)}>
        <option value="all">Tüm zamanlar</option>
        <option value="week">Geçen hafta</option>
        <option value="month">Son 1 ay</option>
        <option value="date">Belirli tarih</option>
      </select></label>
      {period === 'date' && <label>Tarih<input type="date" value={exact} max={date} onChange={event => setExact(event.target.value)} /></label>}
    </div>
    {!results.length && <p className="empty">{group ? 'Bu filtrelere uyan kaldırış kaydı yok.' : 'Kaldırışları görmek için kas grubu seç.'}</p>}
    {results.map(({ lift, workout, date, key }) => <section className="lift-record" key={key}>
      <div className="row between"><div><h3>{lift.name}</h3>
        <p className="muted"><time dateTime={date}>{dateLabel(new Date(date + 'T12:00:00'))} {date.slice(0, 4)}</time> · {workout.name}</p>
      </div><strong>{lift.sets.length} set</strong></div>
      <ul>{lift.sets.map(set => <li key={set.number}>
        <span>{set.number}. set</span><b>{set.kg !== undefined ? `${set.kg.toLocaleString('tr-TR')} kg` : '—'}</b>
        <span>{'seconds' in set ? `${set.seconds} sn` : `${set.reps} tekrar`}</span>
      </li>)}</ul>
    </section>)}
  </article>;
}
