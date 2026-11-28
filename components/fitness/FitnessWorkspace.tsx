import React, { ReactNode, useState } from 'react';
import { HistoryEvent, PRCalcResult, User, ViewState } from '../../types';
import { logo, paths } from './icons';
import { dayKey, dateLabel, FitnessStore, offsetDate, posturePlan, totals, useFitness } from './data';
import { measurements, Metrics, ProgressChart } from './Progress';
import { Nutrition, NutritionSummary } from './Nutrition';
import { changeWorkout, Posture, PostureSummary, Workout, WorkoutHero } from './Training';
import { Check, Field, FormDialog, Icon, Title } from './ui';
import './design.css';

const navigation = [
  ['dashboard', 'home', 'Ana Sayfa'],
  ['workout', 'dumbbell', 'Antrenman'],
  ['nutrition', 'food', 'Beslenme'],
  ['posture', 'person', 'Postür'],
  ['progress', 'chart', 'Gelişim'],
] as const;

const tools = [
  ['settings', 'user', 'Profil'],
  ['settings', 'settings', 'Ayarlar'],
  ['calculator', 'dumbbell', '1RM Hesaplayıcı'],
  ['notes', 'layers', 'Notlar'],
  ['assistant', 'more', 'AI Asistanı'],
  ['about', 'more', 'Hakkında'],
] as const;

type Destination = readonly [ViewState, keyof typeof paths, string];
type Props = {
  user: User; view: ViewState; onNavigate: (view: ViewState) => void;
  history: HistoryEvent[]; lastPr?: PRCalcResult; children?: ReactNode;
};

function NavItems({ items, view, onNavigate }: { items: readonly Destination[]; view: ViewState; onNavigate: Props['onNavigate'] }) {
  return <>{items.map(([key, icon, label]) => <button key={label} className={view === key ? 'active' : ''}
    aria-current={view === key ? 'page' : undefined} onClick={() => onNavigate(key)}><Icon name={icon} />{label}</button>)}</>;
}

function Home({ store, onNavigate, keyDate }: { store: FitnessStore; onNavigate: Props['onNavigate']; keyDate: string }) {
  const days = store.data.days ?? {};
  const today = days[keyDate] ?? {};
  const recent = Array.from({ length: 30 }, (_, index) => dayKey(offsetDate(index - 29)));
  const active = new Set([
    ...recent.filter(key => days[key]?.workout?.completed || days[key]?.meals?.length || days[key]?.posture?.length || days[key]?.water || days[key]?.measurement),
  ]);
  const checks = [
    ['Antrenmanı tamamla', !!today.workout?.completed, () => onNavigate('workout')],
    ['Beslenme kaydı yap', !!today.meals?.length, () => onNavigate('nutrition')],
    ['Postür rutinini uygula', today.posture?.length === posturePlan.length, () => onNavigate('posture')],
    ['Su hedefini tamamla', !!today.water, () => store.updateDay(keyDate, day => ({ ...day, water: !day.water }))],
  ] as const;
  const entries = measurements(days);
  return <section className="page" id="home">
    <div className="welcome"><div className="date">{dateLabel(new Date())}</div><h1>Tekrar hoş geldin.</h1>
      <p>Hedeflerine bir adım daha yaklaşalım.</p></div>
    <div className="homegrid">
      <div className="grid-top">
        <WorkoutHero day={today} home open={() => onNavigate('workout')} start={() => {
          onNavigate('workout');
          if (!today.workout?.active && !today.workout?.completed) void changeWorkout(store, keyDate, 'start');
        }} disabled={store.saving || store.status !== 'ready'} />
        <article className="card consistency">
          <div className="row between"><div><Title icon="calendar">Devamlılık</Title><div className="muted period">Son 30 gün</div></div>
            <span className="mint percent">%{Math.round(active.size / 30 * 100)}</span></div>
          <div className="heat" aria-label="Son 30 günün etkinliği">{recent.map(key => <span
            title={`${key}: ${active.has(key) ? 'etkin' : 'kayıt yok'}`} key={key} className={active.has(key) ? 'on' : ''} />)}</div>
          <span className="muted day-count">{active.size} / 30 gün</span>
        </article>
        <article className="card daily"><Title icon="calendar">Bugün</Title><div className="checklist">
          {checks.map(([label, done, action], index) => <button key={label} className={done ? 'done' : ''}
            aria-pressed={index === 3 ? done : undefined} disabled={index === 3 && (store.saving || store.status !== 'ready')} onClick={action}><Check done={done} />{label}</button>)}
        </div></article>
      </div>
      <div className="lower"><div className="leftstack">
        <Metrics entries={entries} onOpen={() => onNavigate('progress')} /><ProgressChart entries={entries} />
      </div><div className="rightstack">
        <NutritionSummary intake={totals(today.meals)} goals={store.data.goals} />
        <PostureSummary day={today} open={() => onNavigate('posture')} />
      </div></div>
    </div>
  </section>;
}

function Progress({ store, date }: { store: FitnessStore; date: string }) {
  const [editing, setEditing] = useState(false);
  const entries = measurements(store.data.days);
  const latest = entries.at(-1);
  return <section className="page">
    <div className="sectionhead"><h1>Gelişim</h1><button className="secondary" onClick={() => setEditing(true)}>+ Ölçüm Ekle</button></div>
    <div className="stack"><Metrics entries={entries} /><ProgressChart entries={entries} />
      <article className="card"><Title icon="chart">Ölçüm geçmişi</Title>
        {entries.length ? [...entries].reverse().map(entry => <div key={entry.date} className="logrow">
          <span>{dateLabel(new Date(entry.date + 'T12:00:00'))}</span><b>{entry.weight} kg · %{entry.fat} · {entry.muscle} kg</b>
        </div>) : <p className="empty">Henüz ölçüm kaydı yok.</p>}
      </article>
    </div>
    {editing && <FormDialog title="Ölçüm Ekle" saving={store.saving} onClose={() => setEditing(false)}
      onSave={form => {
        const waist = form.get('waist');
        const measurement = {
          weight: Number(form.get('weight')), fat: Number(form.get('fat')), muscle: Number(form.get('muscle')),
          ...(waist ? { waist: Number(waist) } : {}),
        };
        return store.updateDay(date, day => ({ ...day, measurement }));
      }}>
      <Field name="weight" label="Kilo (kg)" value={latest?.weight} step={0.1} />
      <Field name="fat" label="Yağ oranı (%)" value={latest?.fat} step={0.1} max={100} />
      <Field name="muscle" label="Kas kütlesi (kg)" value={latest?.muscle} step={0.1} />
      <Field name="waist" label="Bel çevresi (cm)" value={latest?.waist} step={0.1} optional />
      {store.error && <p role="alert">{store.error}</p>}
    </FormDialog>}
  </section>;
}

export function FitnessWorkspace(props: Props) {
  const store = useFitness(props.user.id);
  return <FitnessShell {...props} store={store} />;
}

export function FitnessShell({ user, view, onNavigate, history, lastPr, children, store }: Props & { store: FitnessStore }) {
  const [expanded, setExpanded] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [search, setSearch] = useState('');
  const keyDate = dayKey();
  function navigate(destination: ViewState) {
    onNavigate(destination);
    setSearch('');
    setNotifications(false);
    window.scrollTo(0, 0);
  }
  const matches = [...navigation, ...tools].filter(([, , name]) => name.toLocaleLowerCase('tr').includes(search.trim().toLocaleLowerCase('tr')));
  const brand = <span dangerouslySetInnerHTML={{ __html: logo }} />;
  const ready = store.status === 'ready';
  return <div className="wfit-design" data-page={view === 'dashboard' ? 'home' : view}>
    <div className="wall" />
    <aside className="sidebar">
      <div className="brand">{brand}</div><nav className="nav" aria-label="Ana navigasyon">
        <NavItems items={navigation} view={view} onNavigate={navigate} />
      </nav><div className="rule" />
      <button className="tools" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Diğer / Araçlar <span>{expanded ? '⌃' : '⌄'}</span></button>
      <nav className="nav" aria-label="Diğer araçlar"><NavItems items={expanded ? tools : tools.slice(0, 2)} view={view} onNavigate={navigate} /></nav>
      <div className="quote">“Daha güçlü,<br />daha sağlıklı,<br />daha disiplinli.”<small>WFIT</small></div>
    </aside>
    <main className="main">
      <header className="top"><div className="mobilebrand">{brand}</div>
        <div className="search-wrap"><label className="search"><Icon name="search" size={20} /><input value={search}
          onChange={event => setSearch(event.target.value)} onKeyDown={event => {
            if (event.key === 'Enter' && search.trim() && matches[0]) navigate(matches[0][0]);
            if (event.key === 'Escape') setSearch('');
          }} placeholder="Ara..." aria-label="Sayfa ara" /></label>
          {search.trim() && <nav className="card nav search-results"><NavItems items={matches} view={view} onNavigate={navigate} />
            {!matches.length && <span>Sonuç bulunamadı.</span>}</nav>}
        </div>
        <button className="round" aria-label="Bildirimler" aria-expanded={notifications} onClick={() => setNotifications(!notifications)}>
          <Icon name="bell" />
        </button>
        {notifications && <div className="card notifications" role="status">Yeni bildirimin yok.</div>}
        <button className="profile-button" aria-label="Profil" onClick={() => navigate('settings')}>
          <img className="avatar" src={user.photoUrl || '/fitness/avatar.webp'} alt="" />
        </button>
      </header>
      {view === 'dashboard' && <Home store={store} keyDate={keyDate} onNavigate={navigate} />}
      {!ready && <p className="fitness-status" role="status">{store.status === 'loading' ? 'Kayıtlar yükleniyor…' : 'Kayıtlar alınamadı.'}</p>}
      {!!store.error && <p className="fitness-status" role="alert">{store.error}</p>}
      {ready && view === 'nutrition' && <Nutrition store={store} onBack={() => navigate('dashboard')} />}
      {ready && view === 'workout' && <Workout store={store} date={keyDate} history={history} lastPr={lastPr}
        onBack={() => navigate('dashboard')} onTools={() => navigate('calculator')} />}
      {ready && view === 'posture' && <Posture store={store} date={keyDate} />}
      {ready && view === 'progress' && <Progress store={store} date={keyDate} />}
      {children}
    </main>
    <nav className="bottomnav" aria-label="Mobil navigasyon"><NavItems items={navigation} view={view} onNavigate={navigate} /></nav>
  </div>;
}
