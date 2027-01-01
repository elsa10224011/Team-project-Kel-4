import { api, url, esc, avatar, loadingHtml, errorHtml, toast, setBusy, fmtDate, statusBadge } from '../app.js';

const NOTIF_LABEL = {
  follow: 'Ada yang mengikuti saya',
  comment: 'Komentar baru di resep saya',
  reply: 'Balasan untuk komentar saya',
  recipe_approved: 'Resep saya disetujui',
  recipe_rejected: 'Resep saya ditolak',
  creator_approved: 'Pengajuan kreator disetujui',
  creator_rejected: 'Pengajuan kreator ditolak',
};

export default async function settings(main) {
  main.innerHTML = `<div class="form-page">${loadingHtml()}</div>`;
  let me;
  try { me = await api('/me'); } catch (err) { main.innerHTML = `<div class="form-page">${errorHtml(err.message, false)}</div>`; return; }

  const req = me.creator_request;
  let creatorHtml;
  if (me.role !== 'member') {
    creatorHtml = `<p>Akunmu sudah bisa membagikan resep.</p><a class="btn btn--primary" href="${url('/kreator/resep')}">Buka resep saya</a>`;
  } else if (req && req.status === 'pending') {
    creatorHtml = `<p>${statusBadge('pending')} Pengajuanmu dikirim ${fmtDate(req.created_at)} dan sedang diperiksa admin. Kamu akan menerima notifikasi dan email saat ada keputusan.</p>`;
  } else {
    creatorHtml = `
      ${req && req.status === 'rejected' ? `<div class="notice notice--danger">Pengajuan sebelumnya ditolak. Catatan admin: ${esc(req.admin_note || '-')}</div>` : ''}
      <p class="muted">Kreator bisa mengirim resep. Admin memeriksa pengajuan ini sebelum akunmu bisa menulis resep.</p>
      <form id="f-creator" novalidate>
        <p class="form-error" role="alert"></p>
        <div class="field"><label for="c-reason">Kenapa ingin jadi kreator?</label><textarea class="textarea" id="c-reason" name="reason" required maxlength="1000" placeholder="Ceritakan masakan daerah yang ingin kamu bagikan"></textarea></div>
        <div class="field"><label for="c-link">Tautan contoh masakan (opsional)</label><input class="input" id="c-link" name="sample_link" type="url" maxlength="255" placeholder="https://..."><span class="hint">Misalnya postingan Instagram atau video masakanmu.</span></div>
        <button class="btn btn--primary" type="submit">Kirim pengajuan</button>
      </form>`;
  }

  main.innerHTML = `
  <div class="form-page">
    <h1>Pengaturan</h1>
    <section class="panel" aria-labelledby="h-prof">
      <h2 id="h-prof">Profil</h2>
      <form id="f-prof" novalidate>
        <p class="form-error" role="alert"></p>
        <div class="row" style="align-items:center;margin-bottom:16px">
          <div style="flex:0 0 auto" id="av-prev">${avatar(me, 'lg')}</div>
          <div class="field" style="margin:0"><label for="p-av">Foto profil</label><input class="input" id="p-av" name="avatar" type="file" accept="image/jpeg,image/png,image/webp"><span class="hint">JPG, PNG, atau WebP. Maksimal 2 MB.</span></div>
        </div>
        <div class="field"><label for="p-name">Nama</label><input class="input" id="p-name" name="name" required maxlength="100" value="${esc(me.name)}"></div>
        <div class="field"><label for="p-bio">Bio</label><textarea class="textarea" id="p-bio" name="bio" maxlength="300">${esc(me.bio || '')}</textarea></div>
        <p class="muted">Email: ${esc(me.email)} · Username: @${esc(me.username)}</p>
        <button class="btn btn--primary" type="submit">Simpan profil</button>
      </form>
    </section>

    <section class="panel" id="email" aria-labelledby="h-email">
      <h2 id="h-email">Notifikasi email</h2>
      <p class="muted">Pilih notifikasi yang juga dikirim ke ${esc(me.email)}. Notifikasi di dalam Narasa tetap muncul.</p>
      <form id="f-email">
        <fieldset style="border:0;padding:0;margin:0 0 12px"><legend class="sr-only">Jenis notifikasi email</legend>
        ${Object.entries(NOTIF_LABEL).map(([k, l]) => `<label class="check"><input type="checkbox" name="${k}" ${me.email_notify[k] ? 'checked' : ''}> ${l}</label>`).join('')}
        </fieldset>
        <button class="btn btn--primary" type="submit">Simpan pilihan email</button>
      </form>
    </section>

    <section class="panel" id="kreator" aria-labelledby="h-kreator">
      <h2 id="h-kreator">Jadi kreator</h2>
      ${creatorHtml}
    </section>

    <section class="panel" aria-labelledby="h-pass">
      <h2 id="h-pass">Ganti password</h2>
      <form id="f-pass" novalidate>
        <p class="form-error" role="alert"></p>
        <div class="field"><label for="w-cur">Password lama</label><input class="input" id="w-cur" name="current" type="password" required autocomplete="current-password"></div>
        <div class="field"><label for="w-new">Password baru</label><input class="input" id="w-new" name="password" type="password" required minlength="8" autocomplete="new-password"><span class="hint">Minimal 8 karakter.</span></div>
        <button class="btn btn--primary" type="submit">Ganti password</button>
      </form>
    </section>
  </div>`;

  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();

  const submitter = (formId, handler) => {
    const f = main.querySelector(formId);
    if (!f) return;
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = f.querySelector('.form-error');
      if (err) err.textContent = '';
      const invalid = [...f.elements].find((el) => el.willValidate && !el.checkValidity());
      if (invalid) {
        if (err) err.textContent = `${f.querySelector(`label[for="${invalid.id}"]`).textContent} belum diisi dengan benar.`;
        invalid.focus();
        return;
      }
      const btn = f.querySelector('[type="submit"]');
      setBusy(btn, true);
      try {
        await handler(f);
      } catch (ex) {
        if (err) err.textContent = ex.message; else toast(ex.message, 'error');
      }
      setBusy(btn, false);
    });
  };

  submitter('#f-prof', async (f) => {
    const fd = new FormData(f);
    if (!f.avatar.files.length) fd.delete('avatar');
    const res = await api('/me', { method: 'POST', form: fd });
    me.name = res.name;
    me.bio = res.bio;
    main.querySelector('#av-prev').innerHTML = avatar(res, 'lg');
    f.avatar.value = '';
    toast('Profil tersimpan.');
  });
  submitter('#f-email', async (f) => {
    const prefs = {};
    Object.keys(NOTIF_LABEL).forEach((k) => { prefs[k] = f[k].checked; });
    const fd = new FormData();
    fd.append('name', me.name);
    fd.append('bio', me.bio || '');
    fd.append('email_notify', JSON.stringify(prefs));
    await api('/me', { method: 'POST', form: fd });
    toast('Pilihan email tersimpan.');
  });
  submitter('#f-creator', async (f) => {
    await api('/me/creator-request', { method: 'POST', body: Object.fromEntries(new FormData(f).entries()) });
    toast('Pengajuan terkirim ke admin.');
    main.querySelector('#kreator').innerHTML = `<h2 id="h-kreator">Jadi kreator</h2><p>${statusBadge('pending')} Pengajuanmu sedang diperiksa admin.</p>`;
  });
  submitter('#f-pass', async (f) => {
    await api('/me/password', { method: 'POST', body: Object.fromEntries(new FormData(f).entries()) });
    f.reset();
    toast('Password diganti.');
  });
}
