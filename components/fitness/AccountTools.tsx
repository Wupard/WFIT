import React, { ReactNode, useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { AppSettings, User } from '../../types';
import { auth, logoutUser, sendPasswordResetEmail } from '../../services/firebase';
import { chatWithAI } from '../../services/geminiService';
import { getTranslation } from '../../translations';
import { FitnessStore } from './data';
import { Field, FormDialog, Icon, Tabs, Title } from './ui';

export const defaultSettings: AppSettings = { language: 'tr', theme: 'dark' };

export function ToolPage({ title, children }: { title: string; children: ReactNode }) {
  return <section className="page tool-page"><div className="sectionhead"><h1>{title}</h1></div>{children}</section>;
}

export function AccountProfile({ user, store }: { user: User; store: FitnessStore }) {
  const [photo, setPhoto] = useState<string>();
  const [status, setStatus] = useState('');
  const [reading, setReading] = useState(false);
  const avatar = photo ?? user.photoUrl;
  return <ToolPage title="Profil"><article className="card stack">
    <Title icon="user">Hesabım</Title>
    <div className="account-profile">
      <img className="account-avatar" src={avatar || '/fitness/avatar.webp'} alt="" />
      <div className="stack">
        <div><h2>{user.name}</h2><p className="muted">{user.email}</p></div>
        <label className="account-field">Profil fotoğrafı
          <input type="file" accept="image/png,image/jpeg,image/webp" disabled={reading || store.saving} onChange={async event => {
            const file = event.currentTarget.files?.[0];
            if (!file) return;
            setStatus('');
            setReading(true);
            try {
              const image = await createImageBitmap(file);
              const scale = Math.min(1, 320 / Math.max(image.width, image.height));
              const canvas = document.createElement('canvas');
              canvas.width = Math.max(1, Math.round(image.width * scale));
              canvas.height = Math.max(1, Math.round(image.height * scale));
              canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
              image.close();
              setPhoto(canvas.toDataURL('image/webp', .82));
            } catch {
              setStatus('Bu görsel açılamadı.');
            } finally {
              setReading(false);
            }
          }} />
        </label>
        <div className="tool-actions">
          <button className="secondary" disabled={!avatar || reading || store.saving} onClick={() => setPhoto('')}>Fotoğrafı kaldır</button>
          <button className="secondary" disabled={photo === undefined || reading || store.saving || store.status !== 'ready'}
            onClick={async () => {
              if (photo !== undefined && await store.updateAccount(() => ({ photoUrl: photo }))) {
                setPhoto(undefined);
                setStatus('Profil fotoğrafı kaydedildi.');
              }
            }}>Kaydet</button>
        </div>
        {status && <p className="account-status" role="status">{status}</p>}
      </div>
    </div>
  </article></ToolPage>;
}

export function AccountSettings({ user, settings, store }: { user: User; settings: AppSettings; store: FitnessStore }) {
  const [confirm, setConfirm] = useState(false);
  const [status, setStatus] = useState('');
  const [sending, setSending] = useState(false);
  const canWrite = store.status === 'ready' && !store.saving;
  const updateSettings = (patch: Partial<AppSettings>) => store.updateAccount(previous => ({
    settings: { ...defaultSettings, ...previous.settings, ...patch },
  }));
  return <ToolPage title="Ayarlar">
    <div className="account-grid">
      <article className="card stack">
        <Title icon="settings">Uygulama tercihleri</Title>
        <div className="account-options"><span>Dil</span><Tabs labels={['Türkçe', 'English']} selected={settings.language === 'tr' ? 0 : 1}
          disabled={!canWrite} onSelect={index => void updateSettings({ language: index === 0 ? 'tr' : 'en' })} /></div>
        <div className="account-options"><span>Tema</span><Tabs labels={['Karanlık', 'Aydınlık']} selected={settings.theme === 'dark' ? 0 : 1}
          disabled={!canWrite} onSelect={index => void updateSettings({ theme: index === 0 ? 'dark' : 'light' })} /></div>
      </article>
      <article className="card stack">
        <Title icon="user">Hesap güvenliği</Title><p className="muted">{user.email}</p>
        <div className="tool-actions">
          <button className="secondary" disabled={!user.email || sending} onClick={async () => {
            setSending(true);
            try {
              await sendPasswordResetEmail(auth, user.email);
              setStatus('Şifre sıfırlama bağlantısı gönderildi.');
            } catch {
              setStatus('Şifre sıfırlama bağlantısı gönderilemedi.');
            } finally {
              setSending(false);
            }
          }}>Şifre sıfırlama bağlantısı gönder</button>
          <button className="secondary" disabled={store.saving} onClick={async () => {
            try { await logoutUser(); } catch { setStatus('Oturum kapatılamadı. Tekrar dene.'); }
          }}>Çıkış yap</button>
        </div>
      </article>
      <article className="card stack">
        <Title icon="layers">Kayıtlar</Title>
        <p className="muted">Antrenman, beslenme ve ölçüm kayıtlarını, postür ve su takibini, hedefleri, notları ve sohbet geçmişini temizle.</p>
        <div><button className="secondary danger-action" disabled={!canWrite} onClick={() => setConfirm(true)}>Tüm kayıtları temizle</button></div>
      </article>
    </div>
    {status && <p className="account-status" role="status">{status}</p>}
    {confirm && <FormDialog title="Tüm kayıtları temizle?" submitLabel="Kayıtları kalıcı olarak sil"
      onClose={() => setConfirm(false)} saving={store.saving}
      onSave={async () => {
        const saved = await store.resetRecords();
        if (saved) setStatus('Bu hesaptaki kayıtlar temizlendi.');
        return saved;
      }}>
      <p>Bu işlem kalıcıdır. Profil ve uygulama tercihlerin korunur.</p>
      {store.error && <p role="alert">{store.error}</p>}
    </FormDialog>}
  </ToolPage>;
}

export function Notes({ store }: { store: FitnessStore }) {
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState<string>();
  const notes = store.account.notes ?? [];
  return <ToolPage title="Notlar"><div className="stack">
    <div className="tool-actions"><button className="secondary" disabled={store.status !== 'ready'} onClick={() => setEditing(true)}>
      <Icon name="plus" size={19} /> Not ekle</button></div>
    <div className="account-grid">{notes.map(note => <article className="card stack" key={note.id}>
      <div className="row between"><h2>{note.title}</h2><button className="secondary" aria-label={note.title + ' notunu sil'}
        disabled={store.status !== 'ready'} onClick={() => setRemoving(note.id)}>Sil</button></div>
      <p className="note-content">{note.text}</p><small>{new Date(note.createdAt).toLocaleDateString('tr-TR')}</small>
    </article>)}</div>
    {!notes.length && <article className="card empty">Henüz not kaydı yok.</article>}
  </div>
    {editing && <FormDialog title="Not ekle" saving={store.saving} onClose={() => setEditing(false)} onSave={async form => {
      const title = String(form.get('title')).trim();
      const text = String(form.get('note')).trim();
      if (!title || !text) return false;
      const note = { id: crypto.randomUUID(), title, text, createdAt: new Date().toISOString(), color: '#a4e3cb' };
      return store.updateAccount(previous => ({ notes: [note, ...previous.notes ?? []] }));
    }}>
      <Field label="Başlık" name="title" text /><label>Not<textarea name="note" rows={4} maxLength={3000} required /></label>
      {store.error && <p role="alert">{store.error}</p>}
    </FormDialog>}
    {removing && <FormDialog title="Notu sil?" submitLabel="Notu sil" saving={store.saving}
      onClose={() => setRemoving(undefined)} onSave={() => store.updateAccount(previous => ({
        notes: (previous.notes ?? []).filter(note => note.id !== removing),
      }))}>
      <p>Seçili not hesabından kaldırılacak.</p>{store.error && <p role="alert">{store.error}</p>}
    </FormDialog>}
  </ToolPage>;
}

export function Assistant({ store, user }: { store: FitnessStore; user: User }) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messages = store.account.messages ?? [];
  const key = store.account.resetId;
  useEffect(() => { setInput(''); }, [key]);

  return <ToolPage title="AI Asistanı"><article className="card stack">
    <div className="chat-messages" role="log" aria-label="Sohbet">
      {!messages.length && <p className="empty">Antrenman veya beslenmeyle ilgili bir soru sor.</p>}
      {messages.map(message => <div key={message.id} className={`chat-message ${message.role}`}>
        <strong>{message.role === 'user' ? user.name : 'WFIT'}</strong>
        <ReactMarkdown>{message.text}</ReactMarkdown>
      </div>)}
      {loading && <p role="status" className="muted">Yanıt hazırlanıyor…</p>}
    </div>
    <form className="chat-form" onSubmit={async event => {
      event.preventDefault();
      const question = input.trim();
      if (!question || loading || store.saving || store.status !== 'ready') return;
      setLoading(true);
      try {
        const reply = (await chatWithAI(question)).slice(0, 6000);
        const id = crypto.randomUUID();
        if (await store.updateAccount(previous => ({ messages: [
          ...(previous.messages ?? []).slice(-38),
          { id, role: 'user', text: question },
          { id: id + '-reply', role: 'model', text: reply },
        ] }))) setInput('');
      } finally {
        setLoading(false);
      }
    }}>
      <input aria-label="Mesaj" placeholder="Bir soru yaz…" value={input} maxLength={1500} disabled={loading}
        onChange={event => setInput(event.target.value)} />
      <button className="secondary" disabled={loading || store.saving || !input.trim() || store.status !== 'ready'}>Gönder</button>
    </form>
  </article></ToolPage>;
}

export function AboutTool({ language }: { language: AppSettings['language'] }) {
  const t = (key: Parameters<typeof getTranslation>[1]) => getTranslation(language, key);
  return <ToolPage title={t('about_title')}><div className="stack">
    <article className="card stack">
      <Title icon="home">WFIT</Title><p>{t('about_intro')}</p>
      <blockquote className="about-quote">{t('about_quote')}</blockquote>
      <p className="muted">{t('about_outro')}</p><p className="muted">{t('about_dev_process')}</p>
      <p>{t('about_signoff')}</p>
    </article>
    <article className="card stack">
      <Title icon="user">İletişim</Title>
      <div className="tool-actions"><a href="mailto:wupard@gmail.com">wupard@gmail.com</a><a href="https://www.instagram.com/yusufxkahraman/">@yusufxkahraman</a></div>
      <img className="about-signature" src="/signature-dark-final.png" alt={t('developer_role')} />
    </article>
  </div></ToolPage>;
}
