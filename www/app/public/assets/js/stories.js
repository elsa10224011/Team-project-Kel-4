// Story ala status WhatsApp: hilang setelah 24 jam, bisa disukai dan dikomentari.
import { api, url, esc, state, avatar, timeAgo, toast, handleError, ICON, setBusy, confirmDialog } from './app.js';

export const STORY_BG = {
  terracotta: { label: 'Terakota', color: '#C2410C' },
  cabai: { label: 'Cabai', color: '#9F1239' },
  pandan: { label: 'Pandan', color: '#3F6212' },
  kopi: { label: 'Kopi', color: '#1F2937' },
};
const DURATION = 6000;
const X = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const TRASH = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
const SEND = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-2-7z"/></svg>';
const EYE = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const PAUSE = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>';
const PLAY = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z"/></svg>';

let tray = [];
let trayEl = null;

/** Gambar baris story di kontainer. Mengembalikan daftar pengguna yang punya story. */
export async function renderTray(el) {
  trayEl = el;
  const me = state.user;
  if (!me) { el.hidden = true; return []; }
  try {
    tray = await api('/stories');
  } catch {
    tray = [];
  }
  const mine = tray.find((t) => t.is_me);
  const others = tray.filter((t) => !t.is_me);
  el.hidden = false;
  el.innerHTML = `
    <div class="story story--me reveal">
      <button type="button" class="story__ring${mine ? (mine.unseen ? ' is-new' : ' is-seen') : ' is-empty'}" ${mine ? 'data-open="' + esc(me.username) + '"' : 'data-create'} aria-label="${mine ? 'Lihat story kamu' : 'Buat story'}">${avatar(me)}</button>
      <button type="button" class="story__plus" data-create aria-label="Tambah story">${ICON.plus}</button>
      <span class="story__name">Kamu</span>
    </div>
    ${others.map((t, i) => `
      <div class="story reveal" style="--i:${i + 1}">
        <button type="button" class="story__ring ${t.unseen ? 'is-new' : 'is-seen'}" data-open="${esc(t.user.username)}" aria-label="Lihat story ${esc(t.user.name)}${t.unseen ? ', ada yang baru' : ''}">${avatar(t.user)}</button>
        <span class="story__name">${esc(t.user.name.split(' ')[0])}</span>
      </div>`).join('')}
    ${others.length ? '' : '<p class="story-hint">Belum ada story dari akun lain. Story hilang otomatis setelah 24 jam.</p>'}`;
  return tray;
}

export function bindTray(el) {
  el.addEventListener('click', (e) => {
    const c = e.target.closest('[data-create]');
    if (c) return openCreate();
    const o = e.target.closest('[data-open]');
    if (o) openViewer(o.dataset.open);
  });
}

// ---------- Membuat story ----------
export function openCreate() {
  const d = document.createElement('dialog');
  d.className = 'modal story-create';
  d.setAttribute('aria-labelledby', 'sc-title');
  d.innerHTML = `<form class="modal__body" novalidate>
    <h2 id="sc-title">Buat story</h2>
    <p class="muted" style="margin-top:-4px">Tampil 24 jam untuk pengguna Narasa yang lain.</p>
    <div class="tabs" role="tablist" aria-label="Jenis story">
      <button type="button" role="tab" aria-selected="true" data-kind="image">Foto</button>
      <button type="button" role="tab" aria-selected="false" data-kind="text">Teks</button>
    </div>
    <div class="sc-preview" data-preview>
      <span class="sc-empty">Pilih foto masakanmu</span>
    </div>
    <div data-pane="image">
      <div class="field"><label for="sc-file">Foto</label><input class="input" id="sc-file" type="file" accept="image/jpeg,image/png,image/webp"><span class="hint">JPG, PNG, atau WebP. Maksimal 5 MB.</span></div>
      <div class="field"><label for="sc-cap">Keterangan (opsional)</label><input class="input" id="sc-cap" maxlength="300" placeholder="Masak apa hari ini?"></div>
    </div>
    <div data-pane="text" hidden>
      <div class="field"><label for="sc-text">Isi story</label><textarea class="textarea" id="sc-text" maxlength="300" placeholder="Tulis tips masak, menu hari ini, atau pertanyaan"></textarea></div>
      <fieldset class="swatches"><legend class="label">Warna latar</legend>
        ${Object.entries(STORY_BG).map(([k, v], i) => `<label class="swatch" style="--c:${v.color}"><input type="radio" name="bg" value="${k}" ${i === 0 ? 'checked' : ''}><span class="sr-only">${v.label}</span></label>`).join('')}
      </fieldset>
    </div>
    <p class="form-error" role="alert"></p>
    <div class="modal__actions">
      <button type="button" class="btn btn--ghost" data-cancel>Batal</button>
      <button type="submit" class="btn btn--primary">Bagikan story</button>
    </div>
  </form>`;
  document.body.appendChild(d);
  const form = d.querySelector('form');
  const preview = d.querySelector('[data-preview]');
  const err = d.querySelector('.form-error');
  let kind = 'image';
  let objUrl = null;
  const paint = () => {
    if (kind === 'image') {
      const f = d.querySelector('#sc-file').files[0];
      if (objUrl) URL.revokeObjectURL(objUrl);
      objUrl = f ? URL.createObjectURL(f) : null;
      preview.style.removeProperty('--bg');
      preview.innerHTML = objUrl ? `<img src="${objUrl}" alt="Pratinjau foto story" width="300" height="400">` : '<span class="sc-empty">Pilih foto masakanmu</span>';
    } else {
      const bg = form.querySelector('[name="bg"]:checked').value;
      preview.style.setProperty('--bg', STORY_BG[bg].color);
      preview.innerHTML = `<p class="sc-text">${esc(d.querySelector('#sc-text').value) || 'Tulis sesuatu…'}</p>`;
    }
  };
  d.querySelectorAll('[role="tab"]').forEach((t) => t.addEventListener('click', () => {
    kind = t.dataset.kind;
    d.querySelectorAll('[role="tab"]').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
    d.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== kind; });
    err.textContent = '';
    paint();
  }));
  form.addEventListener('input', paint);
  form.addEventListener('change', paint);
  d.querySelector('[data-cancel]').addEventListener('click', () => d.close());
  d.addEventListener('close', () => { if (objUrl) URL.revokeObjectURL(objUrl); d.remove(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    const fd = new FormData();
    fd.append('type', kind);
    if (kind === 'image') {
      const f = d.querySelector('#sc-file').files[0];
      if (!f) { err.textContent = 'Pilih foto dulu.'; return d.querySelector('#sc-file').focus(); }
      fd.append('image', f);
      fd.append('caption', d.querySelector('#sc-cap').value);
    } else {
      const t = d.querySelector('#sc-text').value.trim();
      if (!t) { err.textContent = 'Tulis isi story dulu.'; return d.querySelector('#sc-text').focus(); }
      fd.append('caption', t);
      fd.append('bg', form.querySelector('[name="bg"]:checked').value);
    }
    const btn = form.querySelector('[type="submit"]');
    setBusy(btn, true, 'Membagikan…');
    try {
      await api('/stories', { method: 'POST', form: fd });
      d.close();
      toast('Story dibagikan. Hilang otomatis setelah 24 jam.');
      if (trayEl) renderTray(trayEl);
    } catch (ex) {
      err.textContent = ex.message;
      setBusy(btn, false);
    }
  });
  d.showModal();
}

// ---------- Melihat story ----------
export async function openViewer(username) {
  const order = tray.map((t) => t.user.username);
  let userIdx = Math.max(0, order.indexOf(username));
  if (!order.includes(username)) order.splice(0, 0, username);

  const d = document.createElement('dialog');
  d.className = 'sv';
  d.setAttribute('aria-label', 'Story');
  d.innerHTML = `<div class="sv__frame">
    <div class="sv__bars" aria-hidden="true"></div>
    <header class="sv__head">
      <a class="sv__who" href="#"></a>
      <div class="sv__tools">
        <button type="button" class="sv__btn" data-pause aria-label="Jeda">${PAUSE}</button>
        <button type="button" class="sv__btn" data-delete aria-label="Hapus story ini" hidden>${TRASH}</button>
        <button type="button" class="sv__btn" data-close aria-label="Tutup story">${X}</button>
      </div>
    </header>
    <div class="sv__content" aria-live="polite"></div>
    <button type="button" class="sv__nav sv__nav--prev" data-prev aria-label="Story sebelumnya"></button>
    <button type="button" class="sv__nav sv__nav--next" data-next aria-label="Story berikutnya"></button>
    <footer class="sv__foot"></footer>
    <section class="sv__panel" hidden aria-label="Aktivitas story"></section>
  </div>`;
  document.body.appendChild(d);
  const $ = (s) => d.querySelector(s);
  let data = null;
  let idx = 0;
  let elapsed = 0;
  let last = 0;
  let paused = false;
  let raf = 0;

  const setPaused = (p) => {
    paused = p;
    $('[data-pause]').innerHTML = p ? PLAY : PAUSE;
    $('[data-pause]').setAttribute('aria-label', p ? 'Lanjutkan' : 'Jeda');
  };
  const tick = (t) => {
    if (!last) last = t;
    if (!paused) elapsed += t - last;
    last = t;
    const fill = d.querySelectorAll('.sv__bar > span')[idx];
    if (fill) fill.style.width = `${Math.min(100, (elapsed / DURATION) * 100)}%`;
    if (elapsed >= DURATION) return next();
    raf = requestAnimationFrame(tick);
  };

  const loadUser = async () => {
    cancelAnimationFrame(raf);
    $('.sv__content').innerHTML = '<span class="spinner" aria-hidden="true"></span>';
    try {
      data = await api('/stories/user/' + encodeURIComponent(order[userIdx]));
    } catch (err) {
      handleError(err);
      return d.close();
    }
    if (!data.stories.length) return nextUser();
    const firstUnseen = data.stories.findIndex((s) => !s.seen);
    idx = data.is_owner || firstUnseen < 0 ? 0 : firstUnseen;
    $('.sv__bars').innerHTML = data.stories.map(() => '<span class="sv__bar"><span></span></span>').join('');
    $('.sv__who').href = url('/u/' + encodeURIComponent(data.user.username));
    show();
  };

  const show = () => {
    cancelAnimationFrame(raf);
    const s = data.stories[idx];
    elapsed = 0;
    last = 0;
    setPaused(false);
    d.querySelectorAll('.sv__bar > span').forEach((b, i) => { b.style.width = i < idx ? '100%' : '0%'; });
    $('.sv__who').innerHTML = `${avatar(data.user, 'sm')}<span><b>${esc(data.user.name)}</b><small>${timeAgo(s.created_at)}</small></span>`;
    $('[data-delete]').hidden = !data.is_owner;
    const frame = $('.sv__frame');
    if (s.type === 'text') {
      frame.style.setProperty('--story-bg', (STORY_BG[s.bg] || STORY_BG.terracotta).color);
      frame.classList.add('is-text');
      $('.sv__content').innerHTML = `<p class="sv__text">${esc(s.caption)}</p>`;
    } else {
      frame.classList.remove('is-text');
      $('.sv__content').innerHTML = `<img src="${esc(s.image)}" alt="Story dari ${esc(data.user.name)}${s.caption ? ': ' + esc(s.caption) : ''}">${s.caption ? `<p class="sv__caption">${esc(s.caption)}</p>` : ''}`;
    }
    $('.sv__content').classList.remove('is-in');
    void $('.sv__content').offsetWidth;
    $('.sv__content').classList.add('is-in');
    $('.sv__panel').hidden = true;
    $('.sv__foot').innerHTML = data.is_owner
      ? `<button type="button" class="sv__stats" data-activity>${EYE}<span>${s.views} dilihat · ${s.likes} suka · ${s.comments} komentar</span></button>`
      : `<form class="sv__reply" data-reply>
          <label class="sr-only" for="sv-msg">Komentar untuk ${esc(data.user.name)}</label>
          <input id="sv-msg" maxlength="500" placeholder="Balas story ${esc(data.user.name.split(' ')[0])}…" autocomplete="off">
          <button type="submit" class="sv__btn" aria-label="Kirim komentar">${SEND}</button>
        </form>
        <button type="button" class="sv__btn sv__like" data-like aria-pressed="${s.liked}" aria-label="${s.liked ? 'Batal suka' : 'Suka story ini'}">${ICON.heart}</button>`;
    if (!data.is_owner && !s.seen) {
      s.seen = true;
      api(`/stories/${s.id}/view`, { method: 'POST' }).catch(() => {});
    }
    raf = requestAnimationFrame(tick);
  };

  const next = () => {
    if (idx < data.stories.length - 1) { idx += 1; return show(); }
    nextUser();
  };
  const prev = () => {
    if (idx > 0) { idx -= 1; return show(); }
    if (userIdx > 0) { userIdx -= 1; loadUser(); } else { elapsed = 0; }
  };
  const nextUser = () => {
    if (userIdx < order.length - 1) { userIdx += 1; return loadUser(); }
    d.close();
  };

  $('[data-next]').addEventListener('click', next);
  $('[data-prev]').addEventListener('click', prev);
  $('[data-close]').addEventListener('click', () => d.close());
  $('[data-pause]').addEventListener('click', () => setPaused(!paused));
  // Tahan untuk menjeda, seperti status WhatsApp.
  ['[data-next]', '[data-prev]'].forEach((sel) => {
    let holdTimer = 0;
    const btn = $(sel);
    btn.addEventListener('pointerdown', () => { holdTimer = setTimeout(() => setPaused(true), 250); });
    btn.addEventListener('pointerup', () => { clearTimeout(holdTimer); if (paused && $('.sv__panel').hidden) { setPaused(false); } });
  });
  $('[data-delete]').addEventListener('click', async () => {
    setPaused(true);
    const s = data.stories[idx];
    if (!(await confirmDialog('Hapus story ini?', 'Story yang dihapus tidak bisa dikembalikan.', 'Hapus'))) return setPaused(false);
    try {
      await api('/stories/' + s.id, { method: 'DELETE' });
      data.stories.splice(idx, 1);
      toast('Story dihapus.');
      if (!data.stories.length) return d.close();
      idx = Math.min(idx, data.stories.length - 1);
      $('.sv__bars').innerHTML = data.stories.map(() => '<span class="sv__bar"><span></span></span>').join('');
      show();
    } catch (err) { handleError(err); setPaused(false); }
  });

  d.addEventListener('focusin', (e) => { if (e.target.matches('#sv-msg')) setPaused(true); });
  d.addEventListener('click', async (e) => {
    const like = e.target.closest('[data-like]');
    if (like) {
      const s = data.stories[idx];
      try {
        const res = await api(`/stories/${s.id}/like`, { method: s.liked ? 'DELETE' : 'POST' });
        s.liked = res.liked;
        like.setAttribute('aria-pressed', String(res.liked));
        like.setAttribute('aria-label', res.liked ? 'Batal suka' : 'Suka story ini');
        if (res.liked) { like.classList.remove('is-pop'); void like.offsetWidth; like.classList.add('is-pop'); }
      } catch (err) { handleError(err); }
      return;
    }
    if (e.target.closest('[data-activity]')) {
      setPaused(true);
      const s = data.stories[idx];
      const panel = $('.sv__panel');
      panel.hidden = false;
      panel.innerHTML = '<span class="spinner" aria-hidden="true"></span>';
      try {
        const [viewers, comments] = await Promise.all([api(`/stories/${s.id}/activity`), api(`/stories/${s.id}/comments`)]);
        panel.innerHTML = `
          <div class="sv__panel-head"><h2>Aktivitas story</h2><button type="button" class="sv__btn" data-panel-close aria-label="Tutup aktivitas">${X}</button></div>
          <h3>Komentar (${comments.length})</h3>
          ${comments.length ? comments.map((c) => `<div class="sv__row">${avatar(c.user, 'sm')}<div><b>${esc(c.user.name)}</b> <small>${timeAgo(c.created_at)}</small><p>${esc(c.body)}</p></div></div>`).join('') : '<p class="muted">Belum ada komentar.</p>'}
          <h3>Dilihat (${viewers.length})</h3>
          ${viewers.length ? viewers.map((v) => `<div class="sv__row">${avatar(v, 'sm')}<div><b>${esc(v.name)}</b> ${v.liked ? '<span class="sv__liked">menyukai</span>' : ''}<small> ${timeAgo(v.seen_at)}</small></div></div>`).join('') : '<p class="muted">Belum ada yang melihat.</p>'}`;
        panel.querySelector('[data-panel-close]').focus();
      } catch (err) {
        panel.innerHTML = `<p class="muted">${esc(err.message)}</p><button type="button" class="btn btn--ghost btn--sm" data-panel-close>Tutup</button>`;
      }
      return;
    }
    if (e.target.closest('[data-panel-close]')) {
      $('.sv__panel').hidden = true;
      setPaused(false);
    }
  });
  d.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $('#sv-msg');
    const body = input.value.trim();
    if (!body) return input.focus();
    try {
      await api(`/stories/${data.stories[idx].id}/comments`, { method: 'POST', body: { body } });
      input.value = '';
      input.blur();
      toast(`Komentar terkirim ke ${data.user.name}.`);
      setPaused(false);
    } catch (err) { handleError(err); }
  });
  d.addEventListener('keydown', (e) => {
    if (e.target.matches('input')) {
      if (e.key === 'Escape') { e.preventDefault(); e.target.blur(); setPaused(false); }
      return;
    }
    if (e.key === 'ArrowRight') next();
    if (e.key === 'ArrowLeft') prev();
    if (e.key === ' ') { e.preventDefault(); setPaused(!paused); }
  });
  d.addEventListener('close', () => {
    cancelAnimationFrame(raf);
    d.remove();
    if (trayEl) renderTray(trayEl);
  });

  d.showModal();
  $('[data-close]').focus();
  loadUser();
}
