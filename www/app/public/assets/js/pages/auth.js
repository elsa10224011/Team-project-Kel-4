import { api, url, state, setBusy } from '../app.js';

// Ilustrasi buatan sendiri dengan warna Narasa: panci beruap bergembok (masuk) dan kartu resep di layar (daftar).
const ART_LOGIN = `<svg viewBox="0 0 160 120" aria-hidden="true" width="160" height="120">
  <path d="M58 22c-6 8 6 12 0 20M78 16c-6 8 6 12 0 20M98 22c-6 8 6 12 0 20" fill="none" stroke="#F4A261" stroke-width="4" stroke-linecap="round"/>
  <rect x="30" y="50" width="96" height="10" rx="5" fill="#9A3412"/>
  <path d="M36 60h84v30a18 18 0 0 1-18 18H54a18 18 0 0 1-18-18z" fill="#C2410C"/>
  <rect x="18" y="66" width="18" height="8" rx="4" fill="#9A3412"/><rect x="120" y="66" width="18" height="8" rx="4" fill="#9A3412"/>
  <path d="M60 78h36" stroke="#FDBA74" stroke-width="4" stroke-linecap="round"/>
  <g transform="translate(108 70)"><path d="M10 14v-6a8 8 0 0 1 16 0v6" fill="none" stroke="#1F2937" stroke-width="4"/><rect x="4" y="14" width="28" height="24" rx="5" fill="#F4B740"/><circle cx="18" cy="25" r="3.5" fill="#1F2937"/><rect x="16.5" y="26" width="3" height="7" rx="1.5" fill="#1F2937"/></g>
</svg>`;
const ART_REGISTER = `<svg viewBox="0 0 160 120" aria-hidden="true" width="160" height="120">
  <rect x="24" y="14" width="112" height="76" rx="8" fill="#1F2937"/>
  <rect x="31" y="21" width="98" height="62" rx="4" fill="#FFF7ED"/>
  <rect x="40" y="30" width="30" height="40" rx="4" fill="#F4B740"/>
  <path d="M46 40h18M46 48h18M46 56h12" stroke="#9A3412" stroke-width="3" stroke-linecap="round"/>
  <path d="M78 34h40M78 44h40M78 54h28" stroke="#C2410C" stroke-width="4" stroke-linecap="round"/>
  <rect x="78" y="62" width="32" height="10" rx="5" fill="#C2410C"/>
  <path d="M72 90h16l4 14H68z" fill="#374151"/><rect x="56" y="104" width="48" height="6" rx="3" fill="#1F2937"/>
  <circle cx="128" cy="24" r="14" fill="#C2410C"/><path d="M128 17v14M121 24h14" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>
</svg>`;

const EYE = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.8-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
const BACK = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>';

export default async function auth(main, page) {
  const isLogin = page === 'login';
  const next = new URLSearchParams(location.search).get('next') || '';
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '';
  const q = safeNext ? '?next=' + encodeURIComponent(safeNext) : '';

  main.innerHTML = `
  <div class="auth-card">
    <header class="auth-hero">
      <a class="auth-back" href="${url('/')}" aria-label="Kembali ke beranda">${BACK}</a>
      <p class="auth-brand">nara<span>s</span>a</p>
      <h1>${isLogin ? 'Selamat datang kembali' : 'Gabung di Narasa'}</h1>
      <p class="auth-sub">${isLogin ? 'Masuk untuk lanjut memasak resep Nusantara' : 'Simpan resep, atur menu harian, dan bagikan masakanmu'}</p>
      <svg class="auth-cloud" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60V34c22-14 44-16 62 0 14-24 46-30 70-12 18-20 52-22 72 0 22-22 58-20 74 4 18-14 44-12 58 6 18-12 42-12 64 2V60z"/></svg>
    </header>
    <div class="auth-art">${isLogin ? ART_LOGIN : ART_REGISTER}</div>
    <form id="auth" class="auth-form" novalidate>
      <p class="form-error" role="alert"></p>
      ${isLogin ? '' : `
      <div class="uf"><label for="a-name">Nama</label><input id="a-name" name="name" required maxlength="100" autocomplete="name" placeholder="Nama lengkapmu"></div>
      <div class="uf"><label for="a-user">Username</label><input id="a-user" name="username" required maxlength="40" pattern="[a-z0-9_.]{3,40}" autocomplete="username" placeholder="contoh: dapur_igo" aria-describedby="a-user-h"><span class="hint" id="a-user-h">Huruf kecil, angka, titik, atau garis bawah.</span></div>`}
      <div class="uf"><label for="a-email">Email</label><input id="a-email" name="email" type="email" required autocomplete="email" placeholder="nama@email.com"></div>
      <div class="uf uf--pass"><label for="a-pass">Password</label><input id="a-pass" name="password" type="password" required minlength="${isLogin ? 1 : 8}" autocomplete="${isLogin ? 'current-password' : 'new-password'}" placeholder="${isLogin ? 'Password akunmu' : 'Minimal 8 karakter'}">
        <button type="button" class="uf__eye" aria-label="Tampilkan password" aria-pressed="false">${EYE}</button></div>
      <button class="btn btn--grad btn--block" type="submit">${isLogin ? 'Masuk' : 'Daftar'}</button>
      <a class="btn btn--soft btn--block" href="${url((isLogin ? '/daftar' : '/login') + q)}">${isLogin ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'}</a>
    </form>
  </div>`;

  const form = main.querySelector('#auth');
  const errBox = form.querySelector('.form-error');
  const eye = form.querySelector('.uf__eye');
  eye.addEventListener('click', () => {
    const show = form.password.type === 'password';
    form.password.type = show ? 'text' : 'password';
    eye.innerHTML = show ? EYE_OFF : EYE;
    eye.setAttribute('aria-pressed', String(show));
    eye.setAttribute('aria-label', show ? 'Sembunyikan password' : 'Tampilkan password');
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errBox.textContent = '';
    const invalid = [...form.elements].find((el) => el.willValidate && !el.checkValidity());
    if (invalid) {
      const label = form.querySelector(`label[for="${invalid.id}"]`).textContent;
      errBox.textContent = invalid.validity.valueMissing ? `${label} wajib diisi.` : `${label} belum sesuai format.`;
      invalid.focus();
      return;
    }
    const btn = form.querySelector('[type="submit"]');
    setBusy(btn, true, isLogin ? 'Masuk…' : 'Mendaftar…');
    try {
      const body = Object.fromEntries(new FormData(form).entries());
      const res = await api(isLogin ? '/auth/login' : '/auth/register', { method: 'POST', body });
      state.csrf = res.csrf;
      location.href = url(safeNext || (res.user.role === 'admin' ? '/admin' : '/'));
    } catch (err) {
      errBox.textContent = err.message;
      setBusy(btn, false);
    }
  });
  form.querySelector('input').focus();
}
