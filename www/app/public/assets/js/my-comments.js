import { api, url, esc, timeAgo, loadInto, emptyHtml } from '../app.js';

export default async function myComments(main) {
  main.innerHTML = `
  <div class="container" style="max-width:760px">
    <div class="page-head"><h1>Riwayat komentar</h1><p class="muted">Semua komentar dan balasan yang pernah kamu tulis, terbaru di atas.</p></div>
    <div id="list"></div>
  </div>`;
  const list = main.querySelector('#list');
  loadInto(list, () => api('/me/comments'), (items) => {
    list.innerHTML = items.length
      ? `<div class="comments">${items.map((c) => `
        <div class="panel">
          <p class="muted" style="margin:0 0 4px">${c.is_reply ? 'Balasan' : 'Komentar'} di <a href="${url('/resep/' + encodeURIComponent(c.recipe.slug) + '#komentar-' + c.id)}">${esc(c.recipe.title)}</a> · ${timeAgo(c.created_at)}</p>
          <p class="comment__body" style="margin:0">${esc(c.body)}</p>
        </div>`).join('')}</div>`
      : emptyHtml('Kamu belum menulis komentar', 'Komentar yang kamu tulis di halaman resep akan tercatat di sini.', `<a class="btn btn--primary" href="${url('/resep')}">Cari resep</a>`);
  });
}
