import { api, url, esc, timeAgo, loadInto, emptyHtml, handleError, toast } from '../app.js';

export default async function notifications(main) {
  main.innerHTML = `
  <div class="container" style="max-width:760px">
    <div class="page-head section__head" style="align-items:center">
      <h1 style="margin:0">Notifikasi</h1>
      <button type="button" class="btn btn--ghost btn--sm" id="all-read">Tandai semua dibaca</button>
    </div>
    <p class="muted">Salinan notifikasi juga dikirim ke email. Atur jenisnya di <a href="${url('/pengaturan#email')}">Pengaturan</a>.</p>
    <div id="n-list"></div>
  </div>`;
  const list = main.querySelector('#n-list');
  const setBadge = (n) => {
    const bell = document.querySelector('.bell');
    if (!bell) return;
    bell.querySelector('.bell__count')?.remove();
    bell.setAttribute('aria-label', n ? `Notifikasi, ${n} belum dibaca` : 'Notifikasi');
    if (n) bell.insertAdjacentHTML('beforeend', `<span class="bell__count" aria-hidden="true">${n > 9 ? '9+' : n}</span>`);
  };
  const load = () => loadInto(list, () => api('/notifications'), (items) => {
    if (!items.length) {
      list.innerHTML = emptyHtml('Belum ada notifikasi', 'Kamu akan diberi tahu saat ada yang mengikutimu, mengomentari resepmu, atau saat admin memutuskan pengajuanmu.');
      return;
    }
    list.innerHTML = `<ul class="checklist" style="gap:8px">${items.map((n) => `
      <li class="member" style="${n.is_read == 1 ? '' : 'border-color:var(--primary);border-width:2px'}">
        <div class="member__info" style="white-space:normal">
          ${n.link ? `<a href="${url(n.link)}" data-read="${n.id}">${esc(n.message)}</a>` : `<span>${esc(n.message)}</span>`}
          <p>${timeAgo(n.created_at)}${n.is_read == 1 ? '' : ' · <b>Baru</b>'}</p>
        </div>
      </li>`).join('')}</ul>`;
  });
  list.addEventListener('click', (e) => {
    const a = e.target.closest('[data-read]');
    if (a) api('/notifications/read', { method: 'POST', body: { id: Number(a.dataset.read) } }).catch(() => {});
  });
  main.querySelector('#all-read').addEventListener('click', async () => {
    try {
      const res = await api('/notifications/read', { method: 'POST', body: {} });
      setBadge(res.unread);
      toast('Semua notifikasi ditandai dibaca.');
      load();
    } catch (err) { handleError(err); }
  });
  load();
}
