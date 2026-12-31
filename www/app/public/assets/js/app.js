// Inti frontend Narasa: panggilan API, komponen kecil, dan pemuat halaman.
const boot = window.NARASA;
export const BASE = boot.base;
export const state = { user: boot.user, csrf: boot.csrf };
export const params = boot.params || {};

export const url = (p) => BASE + p;

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export async function api(path, { method = 'GET', body, form } = {}) {
  const opts = { method, headers: { Accept: 'application/json' }, credentials: 'same-origin' };
  if (method !== 'GET') opts.headers['X-CSRF-Token'] = state.csrf;
  if (form) {
    opts.body = form;
  } else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(url('/api' + path), opts);
  } catch {
    throw new ApiError(0, 'Tidak bisa terhubung ke server. Periksa koneksi internetmu.');
  }
  let json = null;
  try { json = await res.json(); } catch { /* respons bukan JSON */ }
  if (!res.ok || !json) {
    if (res.status === 401) {
      throw new ApiError(401, (json && json.error && json.error.message) || 'Silakan masuk terlebih dahulu.');
    }
    throw new ApiError(res.status, (json && json.error && json.error.message) || 'Terjadi kesalahan. Coba lagi.');
  }
  return json.data;
}

export function toast(message, type = 'info') {
  const region = document.querySelector('.toast-region');
  const el = document.createElement('div');
  el.className = 'toast' + (type === 'error' ? ' toast--error' : '');
  el.textContent = message;
  region.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

export function requireLoginThen(next) {
  location.href = url('/login?next=' + encodeURIComponent(next || location.pathname));
}

export function handleError(err) {
  if (err instanceof ApiError && err.status === 401) {
    requireLoginThen();
    return;
  }
  toast(err.message || 'Terjadi kesalahan.', 'error');
}

// ---------- Tanggal dan angka ----------
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export function parseDate(s) {
  if (!s) return null;
  const [d, t = '00:00:00'] = s.split(' ');
  const [y, m, day] = d.split('-').map(Number);
  const [hh, mm] = t.split(':').map(Number);
  return new Date(y, m - 1, day, hh, mm);
}
export function fmtDate(s, withTime = false) {
  const d = typeof s === 'string' ? parseDate(s) : s;
  if (!d) return '';
  let out = `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
  if (withTime) out += `, ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
  return out;
}
export function timeAgo(s) {
  const d = parseDate(s);
  if (!d) return '';
  const sec = Math.round((Date.now() - d.getTime()) / 1000);
  if (sec < 60) return 'baru saja';
  if (sec < 3600) return `${Math.floor(sec / 60)} menit lalu`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} jam lalu`;
  if (sec < 604800) return `${Math.floor(sec / 86400)} hari lalu`;
  return fmtDate(d);
}
export function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function minutes(m) {
  if (m == null) return '';
  if (m < 60) return `${m} menit`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} jam ${r} menit` : `${h} jam`;
}

// ---------- Komponen ----------
export function avatar(user, size = '') {
  const cls = 'avatar' + (size ? ` avatar--${size}` : '');
  if (user && user.avatar) {
    return `<span class="${cls}"><img src="${esc(user.avatar)}" alt="" width="96" height="96" loading="lazy"></span>`;
  }
  const initial = ((user && user.name) || '?').trim().charAt(0).toUpperCase();
  return `<span class="${cls}" aria-hidden="true">${esc(initial)}</span>`;
}

export function dishPlaceholder(title) {
  return `<div class="dish-ph" aria-hidden="true">${esc((title || '?').trim().charAt(0).toUpperCase())}</div>`;
}

export function stars(rating, count) {
  if (!count) return '<span>Belum ada rating</span>';
  return `<span><span class="stars" aria-hidden="true">★</span> ${Number(rating).toFixed(1)} <span class="sr-only">dari 5,</span>(${count})</span>`;
}

export function recipeCard(r, { showStatus = false, eager = false } = {}) {
  const media = r.cover
    ? `<img src="${esc(r.cover)}" alt="" width="400" height="300" ${eager ? '' : 'loading="lazy"'}>`
    : dishPlaceholder(r.title);
  const href = url('/resep/' + encodeURIComponent(r.slug));
  return `<article class="rcard${showStatus ? ' rcard--status' : ''}">
    <div class="rcard__media">${media}${r.province ? `<span class="stamp">${esc(r.province)}</span>` : ''}</div>
    <div class="rcard__body">
      ${showStatus ? `<div>${statusBadge(r.status)}</div>` : ''}
      <h3 class="rcard__title"><a href="${href}">${esc(r.title)}</a></h3>
      <div class="rcard__meta">
        ${stars(r.rating, r.rating_count)}
        ${r.cook_time ? `<span>${minutes(r.cook_time)}</span>` : ''}
        ${r.category ? `<span>${esc(r.category)}</span>` : ''}
      </div>
      ${showStatus ? '' : `<div class="rcard__author">${avatar(r.author, 'sm')}<span>${esc(r.author.name)}</span></div>`}
    </div>
  </article>`;
}

const STATUS_LABEL = {
  pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak',
  active: 'Aktif', blocked: 'Diblokir', open: 'Terbuka', resolved: 'Ditindaklanjuti', dismissed: 'Diabaikan',
};
export function statusBadge(s) {
  return `<span class="badge badge--${esc(s)}">${esc(STATUS_LABEL[s] || s)}</span>`;
}

export const loadingHtml = (text = 'Memuat…') => `<div class="state state--loading" role="status"><span class="spinner" aria-hidden="true"></span> ${esc(text)}</div>`;
export const errorHtml = (msg, retry = true) => `<div class="state state--error" role="alert"><p>${esc(msg)}</p>${retry ? '<button type="button" class="btn btn--ghost" data-retry>Coba lagi</button>' : ''}</div>`;
export const emptyHtml = (title, text = '', action = '') => `<div class="state state--empty"><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}${action}</div>`;

/**
 * Muat data ke sebuah kontainer dengan tiga keadaan: memuat, galat (dengan tombol coba lagi), dan hasil.
 */
export async function loadInto(el, loader, render) {
  el.innerHTML = loadingHtml();
  try {
    const data = await loader();
    render(data);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return requireLoginThen();
    el.innerHTML = errorHtml(err.message);
    el.querySelector('[data-retry]')?.addEventListener('click', () => loadInto(el, loader, render));
  }
}

export function pager(info, onPage) {
  if (!info || info.pages <= 1) return document.createDocumentFragment();
  const nav = document.createElement('nav');
  nav.className = 'pager';
  nav.setAttribute('aria-label', 'Halaman');
  nav.innerHTML = `
    <button type="button" class="btn btn--ghost btn--sm" data-p="${info.page - 1}" ${info.page <= 1 ? 'disabled' : ''}>Sebelumnya</button>
    <span>Halaman ${info.page} dari ${info.pages}</span>
    <button type="button" class="btn btn--ghost btn--sm" data-p="${info.page + 1}" ${info.page >= info.pages ? 'disabled' : ''}>Berikutnya</button>`;
  nav.addEventListener('click', (e) => {
    const b = e.target.closest('[data-p]');
    if (b && !b.disabled) onPage(Number(b.dataset.p));
  });
  return nav;
}

/** Dialog modal berbasis <dialog>. Mengembalikan nilai form saat dikirim, atau null bila dibatalkan. */
export function dialog({ title, body = '', fields = '', submitLabel = 'Simpan', danger = false }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'modal';
    d.setAttribute('aria-labelledby', 'dlg-title');
    d.innerHTML = `<form method="dialog" class="modal__body">
      <h2 id="dlg-title">${esc(title)}</h2>
      ${body ? `<p>${body}</p>` : ''}
      ${fields}
      <p class="form-error" role="alert"></p>
      <div class="modal__actions">
        <button type="button" class="btn btn--ghost" value="cancel">Batal</button>
        <button type="submit" class="btn ${danger ? 'btn--danger' : 'btn--primary'}" value="ok">${esc(submitLabel)}</button>
      </div>
    </form>`;
    document.body.appendChild(d);
    const form = d.querySelector('form');
    let result = null;
    d.querySelector('[value="cancel"]').addEventListener('click', () => d.close());
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const missing = [...form.querySelectorAll('[required]')].find((i) => !i.value.trim());
      if (missing) {
        form.querySelector('.form-error').textContent = 'Lengkapi kolom yang wajib diisi.';
        missing.focus();
        return;
      }
      result = Object.fromEntries(new FormData(form).entries());
      d.close();
    });
    d.addEventListener('close', () => { d.remove(); resolve(result); });
    d.showModal();
    (form.querySelector('input, textarea, select') || form.querySelector('[type="submit"]')).focus();
  });
}

export const confirmDialog = (title, body, label = 'Ya, lanjutkan', danger = true) =>
  dialog({ title, body: esc(body), submitLabel: label, danger }).then((r) => r !== null);

export function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) {
    btn.dataset.label = btn.textContent;
    btn.disabled = true;
    btn.textContent = label || 'Menyimpan…';
  } else {
    btn.disabled = false;
    if (btn.dataset.label) btn.textContent = btn.dataset.label;
  }
}

export async function followToggle(btn, userId, following) {
  if (!state.user) return requireLoginThen();
  setBusy(btn, true, following ? 'Membatalkan…' : 'Mengikuti…');
  try {
    const res = await api(`/users/${userId}/follow`, { method: following ? 'DELETE' : 'POST' });
    setBusy(btn, false);
    btn.textContent = res.following ? 'Diikuti' : 'Ikuti';
    btn.setAttribute('aria-pressed', String(res.following));
    btn.className = res.following ? 'btn btn--ghost btn--sm' : 'btn btn--primary btn--sm';
    btn.dataset.following = res.following ? '1' : '';
    return res;
  } catch (err) {
    setBusy(btn, false);
    handleError(err);
  }
}

export function followButton(u) {
  if (u.is_me) return '';
  return `<button type="button" class="btn ${u.following ? 'btn--ghost' : 'btn--primary'} btn--sm" data-follow="${u.id}" data-following="${u.following ? '1' : ''}" aria-pressed="${u.following ? 'true' : 'false'}">${u.following ? 'Diikuti' : 'Ikuti'}</button>`;
}

export function bindFollowButtons(root, onChange) {
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-follow]');
    if (!b) return;
    const res = await followToggle(b, b.dataset.follow, !!b.dataset.following);
    if (res && onChange) onChange(b, res);
  });
}

export function tabs(container, onSelect) {
  const list = [...container.querySelectorAll('[role="tab"]')];
  const select = (t, focus) => {
    list.forEach((x) => { x.setAttribute('aria-selected', String(x === t)); x.tabIndex = x === t ? 0 : -1; });
    if (focus) t.focus();
    onSelect(t.dataset.tab);
  };
  list.forEach((t, i) => {
    t.tabIndex = t.getAttribute('aria-selected') === 'true' ? 0 : -1;
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const n = list[(i + (e.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length];
        select(n, true);
      }
    });
  });
}


// ---------- Ikon ----------
export const ICON = {
  heart: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 20s-7-4.4-9.2-8.6C1.2 8.3 3 4.5 6.6 4.5c2 0 3.4 1.1 4.4 2.6 1-1.5 2.4-2.6 4.4-2.6 3.6 0 5.4 3.8 3.8 6.9C19 15.6 12 20 12 20z"/></svg>',
  bookmark: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
  share: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
  edit: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  plus: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16"><path d="M12 2l2.4 2.1 3.2-.4.9 3.1 2.8 1.6-1.1 3 1.1 3-2.8 1.6-.9 3.1-3.2-.4L12 22l-2.4-2.1-3.2.4-.9-3.1-2.8-1.6 1.1-3-1.1-3 2.8-1.6.9-3.1 3.2.4z" fill="currentColor"/><path d="M8.5 12l2.3 2.3 4.7-4.6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

const DIFF_LABEL = { mudah: 'Mudah', sedang: 'Sedang', sulit: 'Sulit' };

export function shortCount(n) {
  n = Number(n) || 0;
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace('.0', '') + ' jt';
  if (n >= 1000) return (n / 1000).toFixed(1).replace('.0', '') + ' rb';
  return String(n);
}

/** Kartu feed ala media sosial: penulis, kategori, waktu, judul, foto, fakta, dan aksi. */
export function postCard(r, i = 0) {
  const href = url('/resep/' + encodeURIComponent(r.slug));
  const media = r.cover
    ? `<img src="${esc(r.cover)}" alt="Foto ${esc(r.title)}" width="800" height="450" ${i < 2 ? 'fetchpriority="high"' : 'loading="lazy"'}>`
    : dishPlaceholder(r.title);
  return `<article class="post reveal" style="--i:${i % 6}" data-recipe="${r.id}">
    <a href="${url('/u/' + encodeURIComponent(r.author.username))}" aria-hidden="true" tabindex="-1">${avatar(r.author)}</a>
    <div>
      <div class="post__head">
        <div class="post__who">
          <a href="${url('/u/' + encodeURIComponent(r.author.username))}">${esc(r.author.name)}</a>
          <div class="post__meta">${r.category ? `<span class="chip">${esc(r.category)}</span><span class="dot" aria-hidden="true"></span>` : ''}<span>${timeAgo(r.published_at || r.created_at)}</span>${r.province ? `<span class="dot" aria-hidden="true"></span><span>${esc(r.province)}</span>` : ''}</div>
        </div>
        <button type="button" class="act post__save" data-act="save" aria-pressed="${r.saved ? 'true' : 'false'}" aria-label="${r.saved ? 'Hapus dari simpanan' : 'Simpan resep'}">${ICON.bookmark}</button>
      </div>
      <h2 class="post__title"><a href="${href}">${esc(r.title)}</a></h2>
      ${r.excerpt ? `<p class="post__excerpt">${esc(r.excerpt)}</p>` : ''}
      <a class="post__media" href="${href}" tabindex="-1" aria-hidden="true">${media}</a>
      <div class="post__foot">
        ${r.servings ? `<div class="fact"><small>Porsi</small><b>${r.servings} orang</b></div>` : ''}
        ${r.cook_time ? `<div class="fact"><small>Waktu</small><b>${minutes(r.cook_time)}</b></div>` : ''}
        <div class="fact"><small>Tingkat</small><b>${DIFF_LABEL[r.difficulty] || esc(r.difficulty)}</b></div>
        ${r.rating_count ? `<div class="fact"><small>Rating</small><b>${Number(r.rating).toFixed(1)} (${r.rating_count})</b></div>` : ''}
        <div class="post__actions">
          <button type="button" class="act" data-act="like" aria-pressed="${r.liked ? 'true' : 'false'}" aria-label="${r.liked ? 'Batal suka' : 'Suka'}">${ICON.heart}<span data-likes>${shortCount(r.likes)}</span></button>
          <button type="button" class="act" data-act="share" aria-label="Bagikan resep ${esc(r.title)}">${ICON.share}</button>
        </div>
      </div>
    </div>
  </article>`;
}

/** Tombol suka, simpan, dan bagikan di kartu feed (event delegation). */
export function bindPostActions(root) {
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const post = b.closest('[data-recipe]');
    const id = post.dataset.recipe;
    const act = b.dataset.act;
    if (act === 'share') {
      const link = post.querySelector('.post__title a').href;
      const title = post.querySelector('.post__title a').textContent;
      try {
        if (navigator.share) await navigator.share({ title, url: link });
        else { await navigator.clipboard.writeText(link); toast('Tautan resep disalin.'); }
      } catch { /* dibatalkan pengguna */ }
      return;
    }
    if (!state.user) return requireLoginThen();
    const on = b.getAttribute('aria-pressed') === 'true';
    b.disabled = true;
    try {
      if (act === 'like') {
        const res = await api(`/recipes/${id}/like`, { method: on ? 'DELETE' : 'POST' });
        b.querySelector('[data-likes]').textContent = shortCount(res.likes);
        b.setAttribute('aria-label', res.liked ? 'Batal suka' : 'Suka');
        b.setAttribute('aria-pressed', String(res.liked));
      } else if (act === 'save') {
        await api(`/recipes/${id}/save`, { method: on ? 'DELETE' : 'POST' });
        b.setAttribute('aria-pressed', String(!on));
        b.setAttribute('aria-label', on ? 'Simpan resep' : 'Hapus dari simpanan');
        toast(on ? 'Resep dihapus dari simpanan.' : 'Resep disimpan ke profilmu.');
      }
      if (!on) { b.classList.remove('is-pop'); void b.offsetWidth; b.classList.add('is-pop'); }
    } catch (err) { handleError(err); }
    b.disabled = false;
  });
}

export function skeletonPosts(n = 3) {
  return Array.from({ length: n }, () => `<div class="sk-post" aria-hidden="true"><div class="sk sk-circle"></div><div><div class="sk sk-line" style="width:40%"></div><div class="sk sk-line" style="width:25%"></div><div class="sk sk-line" style="width:60%;height:22px"></div><div class="sk sk-media"></div></div></div>`).join('');
}

// ---------- Panel kanan ----------
async function initSide() {
  const pop = document.getElementById('side-popular');
  const chefs = document.getElementById('side-creators');
  if (!pop || getComputedStyle(document.getElementById('side')).display === 'none') return;
  loadInto(pop, () => api('/recipes?sort=popular&limit=3'), (d) => {
    pop.innerHTML = d.items.length ? d.items.map((r, i) => `
      <a class="mini reveal" style="--i:${i}" href="${url('/resep/' + encodeURIComponent(r.slug))}">
        <span class="mini__img">${r.cover ? `<img src="${esc(r.cover)}" alt="" width="68" height="62" loading="lazy">` : dishPlaceholder(r.title)}</span>
        <span><b>${esc(r.title)}</b><small>oleh ${esc(r.author.name)}</small></span>
      </a>`).join('') : '<p class="muted">Belum ada resep yang tayang.</p>';
  });
  loadInto(chefs, () => api('/creators/featured'), (list) => {
    chefs.innerHTML = list.length ? list.map((u, i) => `
      <div class="chef reveal" style="--i:${i}">
        ${avatar(u)}
        <a class="chef__name" href="${url('/u/' + encodeURIComponent(u.username))}">${esc(u.name)}<span class="verified" title="Kreator">${ICON.check}</span><small>${u.recipes} resep</small></a>
        ${followButton(u)}
      </div>`).join('') : '<p class="muted">Kreator muncul di sini setelah resep pertamanya terbit.</p>';
  });
  bindFollowButtons(chefs);
}

// ---------- Perilaku global header ----------
function initChrome() {
  document.querySelectorAll('.avatar[data-name]').forEach((el) => {
    const tmp = document.createElement('span');
    tmp.innerHTML = avatar({ name: el.dataset.name, avatar: el.dataset.avatar }, 'sm');
    el.replaceWith(tmp.firstElementChild);
  });

  document.querySelectorAll('[data-toggle]').forEach((btn) => {
    const target = document.getElementById(btn.dataset.toggle);
    if (!target) return;
    if (target.hasAttribute('hidden')) target.dataset.panel = '1';
    const close = () => {
      btn.setAttribute('aria-expanded', 'false');
      if (target.dataset.panel) target.hidden = true;
      target.classList.remove('is-open');
    };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      if (target.dataset.panel) target.hidden = !open;
      target.classList.toggle('is-open', open);
      if (open && target.dataset.panel) target.querySelector('a, button')?.focus();
    });
    document.addEventListener('click', (e) => { if (!target.contains(e.target) && btn.getAttribute('aria-expanded') === 'true') close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { close(); btn.focus(); } });
  });

  document.querySelectorAll('[data-action="theme"]').forEach((b) => b.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('narasa-theme', next); } catch { /* penyimpanan diblokir */ }
  }));

  document.querySelectorAll('[data-action="logout"]').forEach((b) => b.addEventListener('click', async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
      location.href = url('/');
    } catch (err) { handleError(err); }
  }));
}

const PAGES = {
  home: 'home', recipes: 'recipes', recipe: 'recipe', cook: 'cook', profile: 'profile',
  login: 'auth', register: 'auth', members: 'members', planner: 'planner', plan: 'cook',
  notifications: 'notifications', settings: 'settings', 'my-comments': 'my-comments',
  'my-recipes': 'my-recipes', 'recipe-form': 'recipe-form',
  'admin-dashboard': 'admin', 'admin-recipes': 'admin', 'admin-creators': 'admin', 'admin-users': 'admin',
  'admin-comments': 'admin', 'admin-reports': 'admin', 'admin-categories': 'admin', 'admin-provinces': 'admin',
};

async function start() {
  initChrome();
  initSide();
  const main = document.getElementById('main');
  const page = main.dataset.page;
  if (page === 'not-found' || page === 'forbidden') {
    const title = page === 'forbidden' ? 'Halaman ini khusus admin' : 'Halaman tidak ditemukan';
    main.innerHTML = `<div class="container section">${emptyHtml(title, page === 'forbidden' ? 'Masuk dengan akun admin untuk membukanya.' : 'Alamatnya mungkin salah ketik atau resepnya sudah dihapus.', `<a class="btn btn--primary" href="${url('/resep')}">Lihat semua resep</a>`)}</div>`;
    return;
  }
  const mod = PAGES[page];
  if (!mod) return;
  try {
    const m = await import(`./pages/${mod}.js`);
    await m.default(main, page);
  } catch (err) {
    console.error(err);
    main.innerHTML = `<div class="container section">${errorHtml('Halaman gagal dimuat. Muat ulang halaman ini.', false)}</div>`;
  }
}

start();
