import React, { useState, useEffect } from 'react';
import { FitnessWorkspace } from './components/fitness/FitnessWorkspace';
import { getTranslation } from './translations';
import { Dashboard } from './components/Dashboard';

import { Calculators } from './components/Calculators';
import { Settings } from './components/Settings';
import { Login } from './components/Login';
import { About } from './components/About';
import { AIChatbot } from './components/AIChatbot';
import { User, ViewState, PRCalcResult, AppSettings, HistoryEvent, StickyNote } from './types';
// FIREBASE IMPORTLARI
import { auth, db, saveUserData, logoutUser } from './services/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { onSnapshot, doc } from 'firebase/firestore';

const sameData = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);

export const App = () => {
  // --- STATE ---
  const [user, setUser] = useState<User | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [loadedUserId, setLoadedUserId] = useState<string>();
  const [view, setView] = useState<ViewState>('dashboard');
  const [settings, setSettings] = useState<AppSettings>({ language: 'tr', theme: 'dark' });

  // Data States
  const [lastPr, setLastPr] = useState<PRCalcResult | undefined>(undefined);
  const [historyLog, setHistoryLog] = useState<HistoryEvent[]>([]);
  const [notes, setNotes] = useState<StickyNote[]>([]); // Notes State



  // 1. FIREBASE AUTH LISTENER & REAL-TIME SYNC
  useEffect(() => {
    let unsubscribeSnapshot: (() => void) | undefined;
    let safetyTimer: ReturnType<typeof setTimeout> | undefined;

    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      unsubscribeSnapshot?.();
      clearTimeout(safetyTimer);
      setLoadedUserId(undefined);
      if (currentUser) {
        setLoadingData(true);
        setHistoryLog([]);
        setNotes([]);
        setLastPr(undefined);
        setSettings({ language: 'tr', theme: 'dark' });
        setUser({
          id: currentUser.uid,
          name: currentUser.displayName || 'User',
          email: currentUser.email || '',
          photoUrl: currentUser.photoURL || undefined
        });

        // Safety: yeni kullanıcıda Firestore dokümanı olmayabilir, max 4sn bekle
        safetyTimer = setTimeout(() => setLoadingData(false), 4000);

        // Real-time listener setup
        let lastLegacySnapshot: string | undefined;
        unsubscribeSnapshot = onSnapshot(doc(db, "users", currentUser.uid), { includeMetadataChanges: true }, (docSnap) => {
          if (docSnap.metadata.hasPendingWrites) return;
          clearTimeout(safetyTimer);
          if (!docSnap.metadata.fromCache) setLoadedUserId(currentUser.uid);
          if (docSnap.exists()) {
            const { fitness: _fitness, ...savedData } = docSnap.data();
            const fingerprint = JSON.stringify(savedData);
            if (fingerprint === lastLegacySnapshot) {
              setLoadingData(false);
              return;
            }
            lastLegacySnapshot = fingerprint;
            if (typeof savedData.photoUrl === 'string') {
              setUser(previous => previous?.id === currentUser.uid && previous.photoUrl !== savedData.photoUrl
                ? { ...previous, photoUrl: savedData.photoUrl }
                : previous);
            }
            if (savedData.historyLog) setHistoryLog(previous => sameData(previous, savedData.historyLog) ? previous : savedData.historyLog);
            if (savedData.lastPr) setLastPr(previous => sameData(previous, savedData.lastPr) ? previous : savedData.lastPr);
            if (savedData.settings) setSettings(previous => {
              const next = { ...previous, ...savedData.settings };
              return sameData(previous, next) ? previous : next;
            });
            if (savedData.notes) setNotes(previous => sameData(previous, savedData.notes) ? previous : savedData.notes);
            
            // LocalStorage sync
            Object.entries(savedData).forEach(([key, value]) => {
              try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
            });
          }
          setLoadingData(false);
        }, (error) => {
          clearTimeout(safetyTimer);
          console.error("Snapshot error:", error);
          setLoadingData(false);
        });

      } else {
        setUser(null);
        setLoadingData(false);
      }
    });

    return () => {
      clearTimeout(safetyTimer);
      unsubscribeAuth();
      if (unsubscribeSnapshot) unsubscribeSnapshot();
    };
  }, []);


  // 2. OTOMATİK VERİ KAYDETME (AUTO SAVE)
  useEffect(() => {
    if (user && !loadingData && loadedUserId === user.id) {
      const timeout = setTimeout(async () => {
        const dataToSave = {
          lastPr,
          settings,
          photoUrl: user?.photoUrl,
          notes,
          historyLog
        };

        try {
          await saveUserData(user.id, dataToSave);
        } catch (error) {
          console.error("Sync error:", error);
        }

        // LocalStorage fallback
        Object.entries(dataToSave).forEach(([key, value]) => {
          try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
        });
        
        try {
          localStorage.setItem('userParams', JSON.stringify({
            photoUrl: user.photoUrl,
            id: user.id
          }));
        } catch (e) { }

      }, 2000); 
      return () => clearTimeout(timeout);
    }
  }, [historyLog, lastPr, settings, user, loadingData, loadedUserId, notes]);

  // Theme Değişikliği
  useEffect(() => {
    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [settings.theme]);

  const handleLogin = (loggedInUser: User) => {
    setUser(loggedInUser);
  };

  const handleLogout = async () => {
    await logoutUser(); 
    setUser(null);
    setView('dashboard');
  };

  const handleSavePr = (pr: PRCalcResult) => {
    setLastPr(pr);
    setHistoryLog(prev => [{
      id: `hp_${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      type: 'workout',
      title: 'New 1RM Record',
      details: `${pr.oneRepMax} kg (Est.)`
    }, ...prev]);
  };

  const handleUpdateProfile = (photoUrl?: string) => {
    if (user) {
      setUser(prev => prev ? { ...prev, ...(photoUrl !== undefined && { photoUrl }) } : null);
    }
  };

  if (loadingData) {
    return (
      <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] flex items-center justify-center relative overflow-hidden font-body">
         <div className="texture-overlay"></div>
        <div className="flex flex-col items-center gap-4 z-10">
          <div className="w-12 h-12 border-4 border-[var(--accent-primary)] border-t-transparent rounded-full animate-spin"></div>
          <p className="text-[var(--text-muted)] animate-pulse tracking-widest uppercase font-heading text-xl">{getTranslation(settings.language, 'loading')}</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  const handleAddNote = (title: string, text: string, color: string) => {
    const newNote: StickyNote = {
      id: Date.now().toString(),
      title,
      text,
      createdAt: new Date().toISOString(),
      color
    };
    setNotes(prev => [...prev, newNote]);
  };

  const handleDeleteNote = (id: string) => {
    setNotes(prev => prev.filter(n => n.id !== id));
  };

  return (
    <FitnessWorkspace key={user.id} view={view} onNavigate={setView} user={user} history={historyLog} lastPr={lastPr}>
      {(view === 'notes' || view === 'settings' || view === 'assistant') && <div className="fitness-tools mobileonly">
        <button className="secondary" onClick={() => setView('notes')}>Notlar</button>
        <button className="secondary" onClick={() => setView('calculator')}>1RM</button>
        <button className="secondary" onClick={() => setView('about')}>Hakkında</button>
        <button className="secondary" onClick={() => setView('assistant')}>AI Asistanı</button>
      </div>}
      {view === 'notes' && <Dashboard user={user} lastPr={lastPr} onNavigate={setView} language={settings.language} notes={notes} onAddNote={handleAddNote} onDeleteNote={handleDeleteNote} />}

      {view === 'calculator' && <Calculators onSavePr={handleSavePr} language={settings.language} />}
      {view === 'settings' && (
        <Settings
          user={user}
          settings={settings}
          onUpdateSettings={setSettings}
          onUpdateProfile={handleUpdateProfile}
          onLogout={handleLogout}
        />
      )}
      {view === 'about' && <About language={settings.language} />}

      <AIChatbot key={user.id} user={user} visible={view === 'assistant'} />
    </FitnessWorkspace>
  );
};

export default App;
