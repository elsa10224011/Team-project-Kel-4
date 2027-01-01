import { api, url, esc, params, avatar, recipeCard, loadInto, emptyHtml, errorHtml, loadingHtml, followToggle, tabs, pager, fmtDate, ApiError } from '../app.js';

export default async function profile(main) {
  main.innerHTML = `<div class="container">${loadingHtml('Memuat profil…')}</div>`;
  let u;
  try {
    u = await api('/users/' + encodeURIComponent(params.username));
  } catch (err) {
    main.innerHTML = `<div class="container section">${err instanceof ApiError && err.status === 404
      ? emptyHtml('Pengguna tidak ditemukan', 'Akun ini mungkin sudah dihapus atau diblokir.')
      : errorHtml(err.message, false)}</div>`;
    return;
  }
  document.title = `${u.name} (@${u.username}) · Narasa`;
  const isCreator = u.role === 'community' || u.role === 'admin';

  main.innerHTML = `
  <div class="container">
    <section class="profile-head">
      ${avatar(u, 'lg')}
      <div style="flex:1;min-width:220px">
        <h1>${esc(u.name)}</h1>
        <p class="muted" style="margin:0">@${esc(u.username)}${isCreator ? ' · Kreator' : ''} · Bergabung ${fmtDate(u.joined)}</p>
        <div class="profile-stats">
          <span><b>${u.recipes_count}</b> resep</span>
          <span><b id="followers">${u.followers}</b> pengikut</span>
          <span><b>${u.following_count}</b> mengikuti</span>
        </div>
        ${u.bio ? `<p>${esc(u.bio)}</p>` : ''}
      </div>
      ${u.is_me
        ? `<a class="btn btn--ghost" href="${url('/pengaturan')}">Ubah profil</a>`
        : `<button type="button" id="follow" class="btn ${u.following ? 'btn--ghost' : 'btn--primary'}" aria-pressed="${u.following}" data-following="${u.following ? '1' : ''}">${u.following ? 'Diikuti' : 'Ikuti'}</button>`}
    </section>
    <div class="tabs" role="tablist" aria-label="Isi profil">
      <button type="button" role="tab" aria-selected="true" aria-controls="p-list" data-tab="recipes">Resep</button>
      <button type="button" role="tab" aria-selected="false" aria-controls="p-list" data-tab="saved">Disimpan</button>
    </div>
    <div id="p-list" role="tabpanel" style="margin-top:20px"></div>
  </div>`;

  main.querySelector('#follow')?.addEventListener('click', async (e) => {
    const b = e.currentTarget;
    const res = await followToggle(b, u.id, !!b.dataset.following);
    if (res) {
      main.querySelector('#followers').textContent = res.followers;
      b.className = res.following ? 'btn btn--ghost' : 'btn btn--primary';
    }
  });

  const list = main.querySelector('#p-list');
  let current = 'recipes';
  const load = (tab, page = 1) => {
    current = tab;
    loadInto(list, () => api(`/users/${encodeURIComponent(u.username)}/${tab}?page=${page}`), (d) => {
      if (!d.items.length) {
        list.innerHTML = tab === 'recipes'
          ? emptyHtml(u.is_me ? 'Kamu belum punya resep yang terbit' : 'Belum ada resep yang terbit',
            u.is_me ? (isCreator ? 'Resep yang sudah disetujui admin akan tampil di sini.' : 'Ajukan diri jadi kreator di Pengaturan untuk mulai berbagi resep.') : '',
            u.is_me ? `<a class="btn btn--primary" href="${url(isCreator ? '/kreator/resep/baru' : '/pengaturan#kreator')}">${isCreator ? 'Tulis resep' : 'Ajukan jadi kreator'}</a>` : '')
          : emptyHtml('Belum ada resep yang disimpan', u.is_me ? 'Tekan Simpan di halaman resep untuk mengumpulkannya di sini.' : '');
        return;
      }
      list.innerHTML = `<div class="grid">${d.items.map((r) => recipeCard(r)).join('')}</div>`;
      list.appendChild(pager(d, (n) => load(current, n)));
    });
  };
  tabs(main.querySelector('[role="tablist"]'), (t) => load(t));
  load('recipes');
}
