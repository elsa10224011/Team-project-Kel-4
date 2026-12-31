import {
  api, url, esc, statusBadge, loadInto, emptyHtml, pager, fmtDate, timeAgo, toast, handleError,
  dialog, confirmDialog, tabs, state,
} from '../app.js';

export default async function admin(main, page) {
  const side = document.getElementById('admin-side');
  side?.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => side.classList.remove('is-open')));
  const views = {
    'admin-dashboard': dashboard,
    'admin-recipes': recipes,
    'admin-creators': creators,
    'admin-users': users,
    'admin-comments': comments,
    'admin-reports': reports,
    'admin-categories': categories,
    'admin-provinces': provinces,
  };
  await views[page](main);
}

const act = async (fn, okMsg, reload) => {
  try {
    await fn();
    if (okMsg) toast(okMsg);
    reload && reload();
  } catch (err) { handleError(err); }
};

// ---------- Dashboard ----------
async function dashboard(main) {
  main.innerHTML = `
    <section aria-labelledby="h-todo"><h2 id="h-todo">Butuh tindakan</h2><div id="todo"></div></section>
    <section aria-labelledby="h-stat"><h2 id="h-stat">Ringkasan</h2><div id="stats"></div></section>
    <div class="dash-grid">
      <section class="panel" aria-labelledby="h-chart">
        <div class="section__head"><h2 id="h-chart" style="margin:0">Pengunjung unik</h2>
          <div class="tabs" role="tablist" aria-label="Rentang grafik">
            <button type="button" role="tab" aria-selected="true" data-tab="7d">7 hari</button>
            <button type="button" role="tab" aria-selected="false" data-tab="30d">30 hari</button>
            <button type="button" role="tab" aria-selected="false" data-tab="12m">12 bulan</button>
          </div></div>
        <div id="chart"></div>
      </section>
      <section class="panel" aria-labelledby="h-top"><h2 id="h-top">Resep paling banyak dilihat</h2><div id="top"></div></section>
      <section class="panel" aria-labelledby="h-login"><h2 id="h-login">Login terbaru</h2><div id="logins"></div></section>
      <section class="panel" aria-labelledby="h-dev"><h2 id="h-dev">Perangkat pengunjung, 30 hari</h2><div id="devices"></div></section>
    </div>`;

  const render = (s, range) => {
    const todo = [
      ['/admin/verifikasi', s.pending_recipes, 'resep menunggu verifikasi'],
      ['/admin/kreator', s.pending_creators, 'pengajuan kreator'],
      ['/admin/laporan', s.open_reports, 'laporan terbuka'],
    ];
    main.querySelector('#todo').innerHTML = `<div class="todo">${todo.map(([href, n, label]) => `<a href="${url(href)}" class="${n ? 'is-hot' : ''}"><b>${n}</b>${label}</a>`).join('')}</div>
      ${s.emails_queued ? `<p class="muted" style="margin-top:10px">${s.emails_queued} email menunggu dikirim. Bila angka ini terus naik, isi pengaturan SMTP di config/config.php.</p>` : ''}`;
    main.querySelector('#stats').innerHTML = `<div class="stats">
      <div class="stat"><b>${s.total_visitors}</b><span>Total pengunjung unik</span></div>
      <div class="stat"><b>${s.visitors_today}</b><span>Pengunjung hari ini (${s.online_now} aktif 5 menit terakhir)</span></div>
      <div class="stat"><b>${s.logins_today}</b><span>Pengguna login hari ini</span></div>
      <div class="stat"><b>${s.total_users}</b><span>Akun terdaftar</span></div>
      <div class="stat"><b>${s.total_recipes}</b><span>Resep tayang</span></div>
    </div>`;
    const max = Math.max(1, ...s.series.map((x) => x.value));
    const label = (l) => range === '12m' ? l.slice(5) + '/' + l.slice(2, 4) : l.slice(8) + '/' + l.slice(5, 7);
    const showEvery = s.series.length > 12 ? 5 : 1;
    main.querySelector('#chart').innerHTML = `<div class="bars" role="img" aria-label="Grafik pengunjung unik per ${range === '12m' ? 'bulan' : 'hari'}: ${s.series.map((x) => `${label(x.label)} ${x.value}`).join(', ')}">
      ${s.series.map((x, i) => `<div class="bars__col"><span class="bars__val">${s.series.length <= 12 ? x.value : ''}</span><div class="bars__bar" style="height:${(x.value / max) * 100}%"></div><span class="bars__lbl">${i % showEvery === 0 ? label(x.label) : ''}</span></div>`).join('')}
    </div>`;
    main.querySelector('#top').innerHTML = s.top_recipes.length
      ? `<ol class="rank">${s.top_recipes.map((r) => `<li><a href="${url('/resep/' + encodeURIComponent(r.slug))}">${esc(r.title)}</a><span>${r.view_count} kali</span></li>`).join('')}</ol>`
      : '<p class="muted">Belum ada resep yang tayang.</p>';
    main.querySelector('#logins').innerHTML = s.recent_logins.length
      ? `<div class="table-wrap"><table class="table" style="min-width:420px"><thead><tr><th scope="col">Email</th><th scope="col">Perangkat</th><th scope="col">Waktu</th></tr></thead><tbody>
        ${s.recent_logins.map((l) => `<tr><td>${esc(l.email)}</td><td>${esc(l.device_type)}</td><td>${timeAgo(l.logged_at)}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="muted">Belum ada login.</p>';
    const totalDev = s.devices.reduce((a, d) => a + Number(d.n), 0);
    main.querySelector('#devices').innerHTML = totalDev
      ? `<ul class="rank rank--plain">${s.devices.map((d) => `<li><span>${esc(d.device_type)}</span><span>${Math.round((d.n / totalDev) * 100)}% (${d.n})</span></li>`).join('')}</ul>`
      : '<p class="muted">Belum ada kunjungan tercatat.</p>';
  };

  const box = main.querySelector('#todo');
  const load = (range = '7d') => loadInto(box, () => api('/admin/stats?range=' + range), (s) => render(s, range));
  tabs(main.querySelector('[role="tablist"]'), load);
  load();
}

// ---------- Resep ----------
async function recipes(main) {
  const verify = location.pathname.endsWith('/verifikasi');
  let cats = [];
  try { cats = await api('/categories'); } catch { /* filter kategori opsional */ }
  main.innerHTML = `
    ${verify ? '<p class="muted">Resep dari kreator, paling lama menunggu di atas. Setujui agar tayang, atau tolak dengan catatan yang bisa diperbaiki kreator.</p>' : ''}
    <div class="toolbar">
      <label class="sr-only" for="q">Cari judul resep</label><input class="input" id="q" type="search" placeholder="Cari judul resep">
      <label class="sr-only" for="cat">Kategori</label><select class="select" id="cat"><option value="">Semua kategori</option>${cats.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
      <label class="sr-only" for="st">Status</label><select class="select" id="st">
        <option value="">Semua status</option><option value="pending"${verify ? ' selected' : ''}>Menunggu</option><option value="approved">Disetujui</option><option value="rejected">Ditolak</option></select>
      <a class="btn btn--primary" href="${url('/kreator/resep/baru')}">Tambah resep</a>
    </div>
    <div id="list"></div>`;
  const list = main.querySelector('#list');
  const q = main.querySelector('#q'), cat = main.querySelector('#cat'), st = main.querySelector('#st');
  let page = 1;
  const load = () => loadInto(list, () => api(`/admin/recipes?page=${page}&q=${encodeURIComponent(q.value)}&category=${cat.value}&status=${st.value}`), (d) => {
    if (!d.items.length) {
      list.innerHTML = st.value === 'pending' && !q.value && !cat.value
        ? emptyHtml('Tidak ada resep yang menunggu', 'Semua pengajuan resep sudah diputuskan.')
        : emptyHtml('Resep tidak ditemukan', 'Ubah kata kunci atau filter.');
      return;
    }
    list.innerHTML = `<div class="table-wrap"><table class="table">
      <caption class="sr-only">Daftar resep</caption>
      <thead><tr><th scope="col">Foto</th><th scope="col">Judul</th><th scope="col">Kreator</th><th scope="col">Kategori</th><th scope="col">Provinsi</th><th scope="col">Status</th><th scope="col">Dilihat</th><th scope="col">Aksi</th></tr></thead>
      <tbody>${d.items.map((r) => `<tr>
        <td>${r.cover ? `<img class="thumb" src="${esc(r.cover)}" alt="" width="52" height="40" loading="lazy">` : `<span class="thumb" aria-hidden="true">${esc(r.title.charAt(0))}</span>`}</td>
        <td><a href="${url('/resep/' + encodeURIComponent(r.slug))}">${esc(r.title)}</a>${r.status === 'rejected' && r.reject_note ? `<br><small class="muted">Catatan: ${esc(r.reject_note)}</small>` : ''}</td>
        <td>@${esc(r.author.username)}</td><td>${esc(r.category || '-')}</td><td>${esc(r.province || '-')}</td>
        <td>${statusBadge(r.status)}</td><td>${r.views}</td>
        <td><div class="actions">
          ${r.status !== 'approved' ? `<button type="button" class="btn btn--ok btn--sm" data-approve="${r.id}">Setujui</button>` : ''}
          ${r.status === 'pending' ? `<button type="button" class="btn btn--danger btn--sm" data-reject="${r.id}" data-title="${esc(r.title)}">Tolak</button>` : ''}
          <a class="btn btn--ghost btn--sm" href="${url('/kreator/resep/' + r.id + '/ubah')}">Ubah</a>
          <button type="button" class="btn btn--danger btn--sm" data-del="${r.id}" data-title="${esc(r.title)}">Hapus</button>
        </div></td></tr>`).join('')}</tbody></table></div>`;
    list.appendChild(pager(d, (n) => { page = n; load(); }));
  });
  list.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.approve) {
      act(() => api(`/admin/recipes/${b.dataset.approve}/approve`, { method: 'POST' }), 'Resep disetujui dan tayang.', load);
    } else if (b.dataset.reject) {
      const v = await dialog({
        title: `Tolak "${b.dataset.title}"`,
        fields: '<div class="field"><label for="d-note">Catatan untuk kreator</label><textarea class="textarea" id="d-note" name="note" required maxlength="500" placeholder="Contoh: takaran bahan belum lengkap"></textarea></div>',
        submitLabel: 'Tolak resep', danger: true,
      });
      if (v) act(() => api(`/admin/recipes/${b.dataset.reject}/reject`, { method: 'POST', body: v }), 'Resep ditolak. Kreator mendapat notifikasi.', load);
    } else if (b.dataset.del) {
      if (await confirmDialog('Hapus resep?', `"${b.dataset.title}" beserta komentar dan rating-nya akan dihapus permanen.`, 'Hapus permanen')) {
        act(() => api('/recipes/' + b.dataset.del, { method: 'DELETE' }), 'Resep dihapus.', load);
      }
    }
  });
  let t;
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { page = 1; load(); }, 300); });
  [cat, st].forEach((s) => s.addEventListener('change', () => { page = 1; load(); }));
  load();
}

// ---------- Pengajuan kreator ----------
async function creators(main) {
  main.innerHTML = `
    <div class="tabs" role="tablist" aria-label="Status pengajuan">
      <button type="button" role="tab" aria-selected="true" data-tab="pending">Menunggu</button>
      <button type="button" role="tab" aria-selected="false" data-tab="approved">Disetujui</button>
      <button type="button" role="tab" aria-selected="false" data-tab="rejected">Ditolak</button>
    </div>
    <div id="list"></div>`;
  const list = main.querySelector('#list');
  let status = 'pending';
  const load = () => loadInto(list, () => api('/admin/creator-requests?status=' + status), (items) => {
    if (!items.length) {
      list.innerHTML = emptyHtml(status === 'pending' ? 'Tidak ada pengajuan yang menunggu' : 'Belum ada pengajuan di status ini', status === 'pending' ? 'Member mengajukan diri dari halaman Pengaturan.' : '');
      return;
    }
    list.innerHTML = items.map((r) => `<article class="req">
      <div class="section__head" style="margin-bottom:8px"><div><b>${esc(r.user.name)}</b> <a href="${url('/u/' + encodeURIComponent(r.user.username))}">@${esc(r.user.username)}</a><br><small class="muted">${esc(r.user.email)} · diajukan ${fmtDate(r.created_at, true)}</small></div>${statusBadge(r.status)}</div>
      <p class="comment__body">${esc(r.reason)}</p>
      ${r.sample_link ? `<p>Contoh masakan: <a href="${esc(r.sample_link)}" target="_blank" rel="noopener noreferrer">${esc(r.sample_link)}</a></p>` : ''}
      ${r.admin_note ? `<p class="muted">Catatan admin: ${esc(r.admin_note)}</p>` : ''}
      ${r.status === 'pending' ? `<div class="actions"><button type="button" class="btn btn--ok btn--sm" data-approve="${r.id}">Setujui jadi kreator</button><button type="button" class="btn btn--danger btn--sm" data-reject="${r.id}" data-name="${esc(r.user.name)}">Tolak</button></div>` : ''}
    </article>`).join('');
  });
  list.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.approve) {
      act(() => api(`/admin/creator-requests/${b.dataset.approve}/approve`, { method: 'POST', body: {} }), 'Pengajuan disetujui. Akun itu sekarang kreator.', load);
    } else if (b.dataset.reject) {
      const v = await dialog({
        title: `Tolak pengajuan ${b.dataset.name}`,
        fields: '<div class="field"><label for="d-note">Catatan</label><textarea class="textarea" id="d-note" name="note" required maxlength="500"></textarea></div>',
        submitLabel: 'Tolak pengajuan', danger: true,
      });
      if (v) act(() => api(`/admin/creator-requests/${b.dataset.reject}/reject`, { method: 'POST', body: v }), 'Pengajuan ditolak.', load);
    }
  });
  tabs(main.querySelector('[role="tablist"]'), (t) => { status = t; load(); });
  load();
}

// ---------- Pengguna ----------
async function users(main) {
  main.innerHTML = `
    <div id="summary"></div>
    <div class="toolbar">
      <label class="sr-only" for="q">Cari email, nama, atau username</label><input class="input" id="q" type="search" placeholder="Cari email, nama, atau username">
      <label class="label" for="from">Daftar dari</label><input class="input" id="from" type="date" style="flex:0 1 170px">
      <label class="label" for="to">sampai</label><input class="input" id="to" type="date" style="flex:0 1 170px">
    </div>
    <div id="list"></div>`;
  const list = main.querySelector('#list');
  const q = main.querySelector('#q'), from = main.querySelector('#from'), to = main.querySelector('#to');
  let page = 1;
  const ROLE = { member: 'Member', community: 'Kreator', admin: 'Admin' };
  const load = () => loadInto(list, () => api(`/admin/users?page=${page}&q=${encodeURIComponent(q.value)}&from=${from.value}&to=${to.value}`), (d) => {
    main.querySelector('#summary').innerHTML = `<div class="stats">
      <div class="stat"><b>${d.summary.total}</b><span>Total pengguna</span></div>
      <div class="stat"><b>${d.summary.login_today}</b><span>Login hari ini</span></div>
      <div class="stat"><b>${d.summary.new_7d}</b><span>Pengguna baru 7 hari</span></div></div>`;
    if (!d.items.length) { list.innerHTML = emptyHtml('Pengguna tidak ditemukan', 'Ubah kata kunci atau rentang tanggal.'); return; }
    list.innerHTML = `<div class="table-wrap"><table class="table">
      <caption class="sr-only">Daftar pengguna</caption>
      <thead><tr><th scope="col">Email</th><th scope="col">Nama</th><th scope="col">Peran</th><th scope="col">Terdaftar</th><th scope="col">Login terakhir</th><th scope="col">Status</th><th scope="col">Aksi</th></tr></thead>
      <tbody>${d.items.map((u) => `<tr>
        <td>${esc(u.email)}</td><td>${esc(u.name)}<br><small class="muted">@${esc(u.username)}</small></td><td>${ROLE[u.role] || esc(u.role)}</td>
        <td>${fmtDate(u.created_at)}</td><td>${u.last_login_at ? timeAgo(u.last_login_at) : '<span class="muted">Belum pernah</span>'}</td>
        <td>${statusBadge(u.status)}</td>
        <td><div class="actions">
          <button type="button" class="btn btn--ghost btn--sm" data-detail="${u.id}">Detail</button>
          ${u.id === state.user.id ? '' : `<button type="button" class="btn ${u.status === 'blocked' ? 'btn--ok' : 'btn--danger'} btn--sm" data-status="${u.status === 'blocked' ? 'active' : 'blocked'}" data-id="${u.id}" data-email="${esc(u.email)}">${u.status === 'blocked' ? 'Aktifkan' : 'Blokir'}</button>
          <button type="button" class="btn btn--danger btn--sm" data-del="${u.id}" data-email="${esc(u.email)}">Hapus</button>`}
        </div></td></tr>`).join('')}</tbody></table></div>`;
    list.appendChild(pager(d, (n) => { page = n; load(); }));
  });
  list.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.detail) {
      try {
        const u = await api('/admin/users/' + b.dataset.detail);
        await dialog({
          title: u.name,
          body: `@${esc(u.username)} · ${esc(u.email)}<br>Terdaftar ${fmtDate(u.created_at)}<br>${u.recipes} resep · ${u.comments} komentar · ${u.followers} pengikut<br>${u.bio ? 'Bio: ' + esc(u.bio) + '<br>' : ''}<br><b>Login terakhir</b><br>${u.logins.length ? u.logins.map((l) => `${fmtDate(l.logged_at, true)} · ${esc(l.device_type)}`).join('<br>') : 'Belum pernah login'}`,
          submitLabel: 'Tutup',
        });
      } catch (err) { handleError(err); }
    } else if (b.dataset.status) {
      const block = b.dataset.status === 'blocked';
      if (block && !(await confirmDialog('Blokir akun?', `${b.dataset.email} tidak bisa masuk sampai diaktifkan lagi.`, 'Blokir'))) return;
      act(() => api(`/admin/users/${b.dataset.id}/status`, { method: 'PUT', body: { status: b.dataset.status } }), block ? 'Akun diblokir.' : 'Akun diaktifkan.', load);
    } else if (b.dataset.del) {
      if (await confirmDialog('Hapus akun permanen?', `${b.dataset.email} beserta resep, komentar, dan menunya akan dihapus. Pilih Blokir bila hanya ingin menghentikan akses.`, 'Hapus permanen')) {
        act(() => api('/admin/users/' + b.dataset.del, { method: 'DELETE' }), 'Akun dihapus.', load);
      }
    }
  });
  let t;
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { page = 1; load(); }, 300); });
  [from, to].forEach((x) => x.addEventListener('change', () => { page = 1; load(); }));
  load();
}

// ---------- Komentar dan rating ----------
async function comments(main) {
  main.innerHTML = `
    <div class="tabs" role="tablist" aria-label="Jenis konten">
      <button type="button" role="tab" aria-selected="true" data-tab="comments">Komentar</button>
      <button type="button" role="tab" aria-selected="false" data-tab="ratings">Rating</button>
    </div>
    <div class="toolbar" id="tb"><label class="sr-only" for="q">Cari isi komentar</label><input class="input" id="q" type="search" placeholder="Cari isi komentar"></div>
    <div id="list"></div>`;
  const list = main.querySelector('#list');
  const q = main.querySelector('#q');
  let tab = 'comments', page = 1;
  const load = () => {
    main.querySelector('#tb').hidden = tab !== 'comments';
    if (tab === 'ratings') {
      return loadInto(list, () => api('/admin/ratings'), (items) => {
        list.innerHTML = items.length ? `<div class="table-wrap"><table class="table"><thead><tr><th scope="col">Pengguna</th><th scope="col">Resep</th><th scope="col">Rating</th><th scope="col">Waktu</th><th scope="col">Aksi</th></tr></thead><tbody>
          ${items.map((r) => `<tr><td>@${esc(r.username)}</td><td><a href="${url('/resep/' + encodeURIComponent(r.slug))}">${esc(r.title)}</a></td><td>${r.score} dari 5</td><td>${timeAgo(r.created_at)}</td>
          <td><button type="button" class="btn btn--danger btn--sm" data-delr="${r.id}">Hapus</button></td></tr>`).join('')}</tbody></table></div>`
          : emptyHtml('Belum ada rating', 'Rating dari member akan tampil di sini.');
      });
    }
    return loadInto(list, () => api(`/admin/comments?page=${page}&q=${encodeURIComponent(q.value)}`), (d) => {
      if (!d.items.length) { list.innerHTML = emptyHtml(q.value ? 'Komentar tidak ditemukan' : 'Belum ada komentar', q.value ? 'Coba kata kunci lain.' : 'Komentar dari member akan tampil di sini.'); return; }
      list.innerHTML = `<div class="table-wrap"><table class="table"><thead><tr><th scope="col">Komentar</th><th scope="col">Pengguna</th><th scope="col">Resep</th><th scope="col">Waktu</th><th scope="col">Aksi</th></tr></thead><tbody>
        ${d.items.map((c) => `<tr><td style="max-width:380px">${c.image ? `<a href="${url('/' + c.image)}" target="_blank" rel="noopener"><img class="thumb" src="${url('/' + c.image)}" alt="Foto hasil masakan" width="52" height="40" loading="lazy" style="margin-bottom:6px"></a>` : ''}<span class="comment__body">${esc(c.body)}</span>${c.parent_id ? '<br><small class="muted">Balasan</small>' : ''}</td><td>@${esc(c.username)}</td>
        <td><a href="${url('/resep/' + encodeURIComponent(c.slug) + '#komentar-' + c.id)}">${esc(c.title)}</a></td><td>${timeAgo(c.created_at)}</td>
        <td><button type="button" class="btn btn--danger btn--sm" data-delc="${c.id}">Hapus</button></td></tr>`).join('')}</tbody></table></div>`;
      list.appendChild(pager(d, (n) => { page = n; load(); }));
    });
  };
  list.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.delc && await confirmDialog('Hapus komentar?', 'Balasan di bawahnya ikut terhapus.', 'Hapus')) {
      act(() => api('/admin/comments/' + b.dataset.delc, { method: 'DELETE' }), 'Komentar dihapus.', load);
    }
    if (b.dataset.delr && await confirmDialog('Hapus rating?', 'Rata-rata rating resep akan dihitung ulang.', 'Hapus')) {
      act(() => api('/admin/ratings/' + b.dataset.delr, { method: 'DELETE' }), 'Rating dihapus.', load);
    }
  });
  let t;
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { page = 1; load(); }, 300); });
  tabs(main.querySelector('[role="tablist"]'), (x) => { tab = x; page = 1; load(); });
  load();
}

// ---------- Laporan ----------
async function reports(main) {
  main.innerHTML = `
    <div class="tabs" role="tablist" aria-label="Status laporan">
      <button type="button" role="tab" aria-selected="true" data-tab="open">Terbuka</button>
      <button type="button" role="tab" aria-selected="false" data-tab="resolved">Ditindaklanjuti</button>
      <button type="button" role="tab" aria-selected="false" data-tab="dismissed">Diabaikan</button>
    </div>
    <div id="list"></div>`;
  const list = main.querySelector('#list');
  let status = 'open';
  const load = () => loadInto(list, () => api('/admin/reports?status=' + status), (items) => {
    if (!items.length) { list.innerHTML = emptyHtml(status === 'open' ? 'Tidak ada laporan terbuka' : 'Belum ada laporan di status ini', status === 'open' ? 'Member bisa melaporkan resep atau komentar dari halaman resep.' : ''); return; }
    list.innerHTML = items.map((r) => `<article class="req">
      <div class="section__head" style="margin-bottom:6px"><div><b>${r.target_type === 'recipe' ? 'Resep' : 'Komentar'}:</b> ${r.target_link ? `<a href="${url(r.target_link)}">${esc(r.target_label)}</a>` : esc(r.target_label)}<br><small class="muted">Dilaporkan @${esc(r.reporter)} · ${timeAgo(r.created_at)}</small></div>${statusBadge(r.status)}</div>
      <p class="comment__body">Alasan: ${esc(r.reason)}</p>
      <div class="actions">
        ${r.status !== 'resolved' ? `<button type="button" class="btn btn--ok btn--sm" data-set="resolved" data-id="${r.id}">Tandai ditindaklanjuti</button>` : ''}
        ${r.status !== 'dismissed' ? `<button type="button" class="btn btn--ghost btn--sm" data-set="dismissed" data-id="${r.id}">Abaikan</button>` : ''}
        ${r.status !== 'open' ? `<button type="button" class="btn btn--ghost btn--sm" data-set="open" data-id="${r.id}">Buka lagi</button>` : ''}
      </div>
    </article>`).join('');
  });
  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-set]');
    if (b) act(() => api('/admin/reports/' + b.dataset.id, { method: 'PUT', body: { status: b.dataset.set } }), 'Status laporan diperbarui.', load);
  });
  tabs(main.querySelector('[role="tablist"]'), (x) => { status = x; load(); });
  load();
}

// ---------- Kategori ----------
async function categories(main) {
  main.innerHTML = `
    <form class="toolbar" id="add"><label class="sr-only" for="n">Nama kategori baru</label><input class="input" id="n" name="name" required maxlength="60" placeholder="Nama kategori baru"><button class="btn btn--primary" type="submit">Tambah kategori</button></form>
    <div id="list"></div>`;
  const list = main.querySelector('#list');
  const load = () => loadInto(list, () => api('/categories/summary'), (items) => {
    list.innerHTML = items.length ? `<div class="table-wrap"><table class="table" style="min-width:480px"><thead><tr><th scope="col">Kategori</th><th scope="col">Resep tayang</th><th scope="col">Aksi</th></tr></thead><tbody>
      ${items.map((c) => `<tr><td>${esc(c.name)}</td><td>${c.total}</td><td><div class="actions"><button type="button" class="btn btn--ghost btn--sm" data-edit="${c.id}" data-name="${esc(c.name)}">Ubah</button><button type="button" class="btn btn--danger btn--sm" data-del="${c.id}" data-name="${esc(c.name)}">Hapus</button></div></td></tr>`).join('')}
      </tbody></table></div>` : emptyHtml('Belum ada kategori', 'Tambahkan kategori pertama di atas.');
  });
  main.querySelector('#add').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.name.value.trim()) return f.name.focus();
    act(() => api('/admin/categories', { method: 'POST', body: { name: f.name.value } }), 'Kategori ditambahkan.', () => { f.reset(); load(); });
  });
  list.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.edit) {
      const v = await dialog({ title: 'Ubah kategori', fields: `<div class="field"><label for="d-n">Nama</label><input class="input" id="d-n" name="name" required maxlength="60" value="${b.dataset.name}"></div>` });
      if (v) act(() => api('/admin/categories/' + b.dataset.edit, { method: 'PUT', body: v }), 'Kategori diperbarui.', load);
    } else if (b.dataset.del && await confirmDialog('Hapus kategori?', `Resep di kategori "${b.dataset.name}" tetap ada, hanya tanpa kategori.`, 'Hapus')) {
      act(() => api('/admin/categories/' + b.dataset.del, { method: 'DELETE' }), 'Kategori dihapus.', load);
    }
  });
  load();
}

// ---------- Provinsi ----------
async function provinces(main) {
  main.innerHTML = `
    <p class="muted">Daftar ini muncul di form resep dan filter. Provinsi yang dinonaktifkan tidak bisa dipilih lagi, tetapi resep lama tetap menampilkannya.</p>
    <form class="toolbar" id="add"><label class="sr-only" for="n">Nama provinsi baru</label><input class="input" id="n" name="name" required maxlength="80" placeholder="Nama provinsi baru"><button class="btn btn--primary" type="submit">Tambah provinsi</button></form>
    <div id="list"></div>`;
  const list = main.querySelector('#list');
  const load = () => loadInto(list, () => api('/admin/provinces'), (items) => {
    list.innerHTML = items.length ? `<div class="table-wrap"><table class="table" style="min-width:520px"><thead><tr><th scope="col">Provinsi</th><th scope="col">Jumlah resep</th><th scope="col">Status</th><th scope="col">Aksi</th></tr></thead><tbody>
      ${items.map((p) => `<tr><td>${esc(p.name)}</td><td>${p.recipes}</td><td>${statusBadge(Number(p.is_active) ? 'active' : 'blocked').replace('Diblokir', 'Nonaktif')}</td>
      <td><div class="actions"><button type="button" class="btn btn--ghost btn--sm" data-edit="${p.id}" data-name="${esc(p.name)}">Ubah nama</button>
      <button type="button" class="btn ${Number(p.is_active) ? 'btn--danger' : 'btn--ok'} btn--sm" data-toggle-active="${p.id}" data-active="${Number(p.is_active) ? 0 : 1}">${Number(p.is_active) ? 'Nonaktifkan' : 'Aktifkan'}</button></div></td></tr>`).join('')}
      </tbody></table></div>` : emptyHtml('Belum ada provinsi', 'Tambahkan provinsi di atas.');
  });
  main.querySelector('#add').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.name.value.trim()) return f.name.focus();
    act(() => api('/admin/provinces', { method: 'POST', body: { name: f.name.value } }), 'Provinsi ditambahkan.', () => { f.reset(); load(); });
  });
  list.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.edit) {
      const v = await dialog({ title: 'Ubah nama provinsi', fields: `<div class="field"><label for="d-n">Nama</label><input class="input" id="d-n" name="name" required maxlength="80" value="${b.dataset.name}"></div>` });
      if (v) act(() => api('/admin/provinces/' + b.dataset.edit, { method: 'PUT', body: v }), 'Provinsi diperbarui.', load);
    } else if (b.dataset.toggleActive) {
      act(() => api('/admin/provinces/' + b.dataset.toggleActive, { method: 'PUT', body: { is_active: Number(b.dataset.active) } }), 'Status provinsi diperbarui.', load);
    }
  });
  load();
}
