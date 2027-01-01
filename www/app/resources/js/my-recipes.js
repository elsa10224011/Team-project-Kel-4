import { api, url, esc, statusBadge, loadInto, emptyHtml, fmtDate, toast, handleError, confirmDialog } from '../app.js';

export default async function myRecipes(main) {
  main.innerHTML = `
  <div class="container">
    <div class="page-head section__head" style="align-items:center">
      <div><h1 style="margin:0">Resep saya</h1><p class="muted" style="margin:0">Status pengajuan: menunggu, disetujui, atau ditolak. Resep yang diubah kembali diperiksa admin.</p></div>
      <a class="btn btn--primary" href="${url('/kreator/resep/baru')}">Tulis resep baru</a>
    </div>
    <div id="list"></div>
  </div>`;
  const list = main.querySelector('#list');
  const load = () => loadInto(list, () => api('/me/recipes'), (items) => {
    if (!items.length) {
      list.innerHTML = emptyHtml('Kamu belum mengirim resep', 'Resep pertamamu akan diperiksa admin sebelum tayang.', `<a class="btn btn--primary" href="${url('/kreator/resep/baru')}">Tulis resep pertama</a>`);
      return;
    }
    list.innerHTML = `<div class="table-wrap"><table class="table">
      <caption class="sr-only">Daftar resep milik saya</caption>
      <thead><tr><th scope="col">Resep</th><th scope="col">Status</th><th scope="col">Catatan admin</th><th scope="col">Dilihat</th><th scope="col">Diperbarui</th><th scope="col">Aksi</th></tr></thead>
      <tbody>${items.map((r) => `<tr>
        <td><a href="${url('/resep/' + encodeURIComponent(r.slug))}">${esc(r.title)}</a></td>
        <td>${statusBadge(r.status)}</td>
        <td>${r.status === 'rejected' ? esc(r.reject_note || '-') : '<span class="muted">-</span>'}</td>
        <td>${r.views}</td>
        <td>${fmtDate(r.created_at)}</td>
        <td><div class="actions"><a class="btn btn--ghost btn--sm" href="${url('/kreator/resep/' + r.id + '/ubah')}">Ubah</a><button type="button" class="btn btn--danger btn--sm" data-del="${r.id}" data-title="${esc(r.title)}">Hapus</button></div></td>
      </tr>`).join('')}</tbody></table></div>`;
  });
  list.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-del]');
    if (!b) return;
    if (!(await confirmDialog('Hapus resep?', `"${b.dataset.title}" beserta komentar dan rating-nya akan dihapus permanen.`, 'Hapus permanen'))) return;
    try {
      await api('/recipes/' + b.dataset.del, { method: 'DELETE' });
      toast('Resep dihapus.');
      load();
    } catch (err) { handleError(err); }
  });
  load();
}
