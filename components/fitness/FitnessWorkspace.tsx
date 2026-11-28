import React, { useRef, useState } from 'react';
import { Folder } from 'lucide-react';
import { User, ViewState } from '../../types';
import { logo, paths } from './icons';
import { dayKey, dateLabel, FitnessStore, offsetDate, posturePlan, totals, useFitness } from './data';
import { measurements, Metrics, ProgressChart } from './Progress';
import { Nutrition, NutritionSummary } from './Nutrition';
import { Posture, PostureSummary, Workout } from './Training';
import { AboutTool, AccountProfile, AccountSettings, defaultSettings, Notes } from './AccountTools';
import { Calculators } from '../Calculators';
import { Check, Field, FormDialog, Icon, Title } from './ui';
import { planDayIndex, weeklyPlan } from './workoutPlan';
import './design.css';

const navigation = [
  ['dashboard', 'home', 'Ana Sayfa'],
  ['workout', 'dumbbell', 'Antrenman'],
  ['nutrition', 'food', 'Beslenme'],
  ['posture', 'person', 'Postür'],
  ['progress', 'chart', 'Gelişim'],
] as const;

const tools = [
  ['profile', 'user', 'Profil'],
  ['settings', 'settings', 'Ayarlar'],
  ['calculator', 'dumbbell', 'Hesaplayıcılar'],
  ['notes', 'layers', 'Notlar'],
  ['about', 'info', 'Hakkında'],
] as const;

type Destination = readonly [ViewState, keyof typeof paths, string];
type Props = {
  user: User; view: ViewState; onNavigate: (view: ViewState) => void;
};

function NavItems({ items, view, onNavigate }: { items: readonly Destination[]; view: ViewState; onNavigate: Props['onNavigate'] }) {
  return <>{items.map(([key, icon, label]) => <button key={label} className={view === key ? 'active' : ''}
    aria-current={view === key ? 'page' : undefined} onClick={() => onNavigate(key)}><Icon name={icon} />{label}</button>)}</>;
}

function Home({ store, onNavigate, keyDate }: { store: FitnessStore; onNavigate: Props['onNavigate']; keyDate: string }) {
  const days = store.data.days ?? {};
  const today = days[keyDate] ?? {};
  const plan = weeklyPlan[planDayIndex(keyDate)];
  const recent = Array.from({ length: 30 }, (_, index) => dayKey(offsetDate(index - 29)));
  const active = new Set([
    ...recent.filter(key => days[key]?.workout?.completed || days[key]?.workouts?.length || days[key]?.meals?.length || days[key]?.posture?.length || days[key]?.water || days[key]?.measurement),
  ]);
  const checks = [
    ['Antrenman kaydı yap', !!(today.workout?.completed || today.workouts?.length), () => onNavigate('workout')],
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
        <article className="card hero workout-home">
          <Title icon="dumbbell">Antrenman</Title>
          <h2>{today.workouts?.length ? today.workouts.at(-1)?.name : plan.name}</h2>
          <p className="muted">{today.workouts?.length ? `${today.workouts.length} antrenman kaydı` : plan.exercises.length ? `${plan.exercises.length} hareket · Haftalık program` : 'Haftalık programda dinlenme günü.'}</p>
          <button className="primary" onClick={() => onNavigate('workout')}>
            Antrenmanı aç <span className="arrowbubble"><Icon name="chevron" size={22} /></span>
          </button>
        </article>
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

export function FitnessWorkspace({ user }: { user: User }) {
  const store = useFitness(user.id);
  const [view, onNavigate] = useState<ViewState>('dashboard');
  return <FitnessShell user={user} view={view} onNavigate={onNavigate} store={store} />;
}

export function FitnessShell({ user, view, onNavigate, store }: Props & { store: FitnessStore }) {
  const [expanded, setExpanded] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [search, setSearch] = useState('');
  const keyDate = dayKey();
  function navigate(destination: ViewState) {
    onNavigate(destination);
    setSearch('');
    setNotifications(false);
    setMobileTools(false);
    window.scrollTo(0, 0);
  }
  const matches = [...navigation, ...tools].filter(([, , name]) => name.toLocaleLowerCase('tr').includes(search.trim().toLocaleLowerCase('tr')));
  const brand = <span dangerouslySetInnerHTML={{ __html: logo }} />;
  const ready = store.status === 'ready';
  const settings = { ...defaultSettings, ...store.account.settings };
  const profile = { ...user, photoUrl: store.account.photoUrl ?? user.photoUrl };
  const toolSelected = tools.slice(2).some(([destination]) => view === destination);
  const mobileToolsTrigger = useRef<HTMLButtonElement | null>(null);
  const [mobileTools, setMobileTools] = useState(false);
  function toggleMobileTools(trigger: HTMLButtonElement) {
    mobileToolsTrigger.current = trigger;
    setMobileTools(open => !open);
  }

  function closeMobileTools() {
    setMobileTools(false);
    mobileToolsTrigger.current?.focus();
  }

  return <div className="wfit-design" data-theme={settings.theme} data-page={view === 'dashboard' ? 'home' : view}>
    <div className="wall" />
    <aside className="sidebar">
      <div className="brand">{brand}</div><nav className="nav" aria-label="Ana navigasyon">
        <NavItems items={navigation} view={view} onNavigate={navigate} />
      </nav><div className="rule" />
      <button className="tools" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Diğer / Araçlar <span>{expanded ? '⌃' : '⌄'}</span></button>
      <nav className="nav sidebar-tools" aria-label="Diğer araçlar"><NavItems items={expanded ? tools : tools.slice(0, 2)} view={view} onNavigate={navigate} /></nav>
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
        <button className="profile-button" aria-label="Profil" onClick={() => navigate('profile')}>
          <img className="avatar" src={profile.photoUrl || '/fitness/avatar.webp'} alt="" />
        </button>
        <button className="round mobileonly" aria-expanded={mobileTools} aria-label="Diğer Araçlar" aria-controls="mobile-tools-panel" onClick={event => toggleMobileTools(event.currentTarget)}>
          <Icon name="more" />
        </button>
      </header>
      {view === 'dashboard' && <Home store={store} keyDate={keyDate} onNavigate={navigate} />}
      {!ready && <p className="fitness-status" role="status">{store.status === 'loading' ? 'Kayıtlar yükleniyor…' : store.status === 'offline' ? 'Çevrimdışısın. Kayıt eklemek için bağlantını kontrol et.' : 'Kayıtlar alınamadı.'}</p>}
      {!!store.error && <p className="fitness-status" role="alert">{store.error}</p>}
      {ready && view === 'nutrition' && <Nutrition store={store} onBack={() => navigate('dashboard')} />}
      {ready && view === 'workout' && <Workout store={store} date={keyDate} onBack={() => navigate('dashboard')} />}
      {ready && view === 'posture' && <Posture store={store} date={keyDate} />}
      {ready && view === 'progress' && <Progress store={store} date={keyDate} />}
      {view === 'profile' && <AccountProfile user={profile} store={store} />}
      {view === 'settings' && <AccountSettings user={profile} settings={settings} store={store} />}
      {view === 'notes' && <Notes store={store} />}
      {view === 'about' && <AboutTool language={settings.language} />}
      {view === 'calculator' && <Calculators key={store.account.resetId} language={settings.language}
        onSavePr={pr => {
          const event = { id: crypto.randomUUID(), date: dayKey(), type: 'workout' as const, title: '1RM kaydı', details: `${pr.oneRepMax} kg` };
          return store.updateAccount(previous => ({ lastPr: pr, historyLog: [event, ...previous.historyLog ?? []] }));
        }} />}
    </main>
    <div className="mobileonly" onKeyDown={event => {
      if (event.key === 'Escape' && mobileTools) {
        event.preventDefault();
        closeMobileTools();
      }
    }}>
      <nav className="bottomnav" aria-label="Mobil navigasyon">
        <NavItems items={navigation} view={view} onNavigate={navigate} />
        <NavItems items={tools.slice(0, 2)} view={view} onNavigate={navigate} />
        <button className={mobileTools || toolSelected ? 'active' : ''} type="button" aria-expanded={mobileTools}
          aria-controls="mobile-tools-panel" onClick={event => toggleMobileTools(event.currentTarget)}>
          <Folder aria-hidden="true" />Diğer Araçlar
        </button>
      </nav>
      {mobileTools && <div>
        <div className="mobile-tools-backdrop" aria-hidden="true" onClick={closeMobileTools} />
        <nav id="mobile-tools-panel" className="nav card mobile-tool-list" aria-label="Diğer Araçlar">
          <div className="row between mobile-tools-heading"><strong>Diğer Araçlar</strong>
            <button type="button" autoFocus={mobileTools} onClick={closeMobileTools}>Kapat</button>
          </div>
          <NavItems items={tools.slice(2)} view={view} onNavigate={destination => {
            closeMobileTools();
            navigate(destination);
          }} />
        </nav>
      </div>}
    </div>
  </div>;
}
