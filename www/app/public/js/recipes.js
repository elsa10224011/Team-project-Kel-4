import { api, url, esc, recipeCard, loadInto, emptyHtml, pager } from '../app.js';

export default async function recipes(main) {
  const qs = new URLSearchParams(location.search);
  main.innerHTML = `
  <div class="container">
    <div class="page-head">
      <h1>Jelajahi resep</h1>
      <p class="muted">Cari berdasarkan nama masakan, lalu saring menurut kategori atau provinsi asal.</p>
    </div>
    <form class="filters" role="search" id="filters">
      <div><label class="sr-only" for="f-q">Kata kunci</label><input class="input" id="f-q" name="q" type="search" placeholder="Cari nama masakan" value="${esc(qs.get('q') || '')}"></div>
      <div><label class="sr-only" for="f-cat">Kategori</label><select class="select" id="f-cat" name="category"><option value="">Semua kategori</option></select></div>
      <div><label class="sr-only" for="f-prov">Provinsi</label><select class="select" id="f-prov" name="province"><option value="">Semua provinsi</option></select></div>
      <div><label class="sr-only" for="f-sort">Urutan</label><select class="select" id="f-sort" name="sort">
        <option value="">Terbaru</option><option value="popular"${qs.get('sort') === 'popular' ? ' selected' : ''}>Paling sering dibuka</option>
      </select></div>
    </form>
    <div id="results" aria-live="polite"></div>
  </div>`;

  const form = main.querySelector('#filters');
  const results = main.querySelector('#results');
  try {
    const [cats, provs] = await Promise.all([api('/categories'), api('/provinces')]);
    form.category.insertAdjacentHTML('beforeend', cats.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join(''));
    form.province.insertAdjacentHTML('beforeend', provs.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join(''));
    form.category.value = qs.get('category') || '';
    form.province.value = qs.get('province') || '';
  } catch { /* filter tetap bisa dipakai tanpa daftar */ }

  let page = Number(qs.get('page') || 1);
  const run = () => {
    const p = new URLSearchParams();
    for (const k of ['q', 'category', 'province', 'sort']) if (form[k].value) p.set(k, form[k].value);
    if (page > 1) p.set('page', page);
    history.replaceState(null, '', url('/resep') + (p.toString() ? '?' + p : ''));
    p.set('limit', 12);
    loadInto(results, () => api('/recipes?' + p), (d) => {
      if (!d.items.length) {
        results.innerHTML = emptyHtml('Resep tidak ditemukan', 'Coba kata kunci lain atau hapus filter kategori dan provinsi.',
          '<button type="button" class="btn btn--ghost" data-reset>Hapus semua filter</button>');
        results.querySelector('[data-reset]').addEventListener('click', () => { form.reset(); form.q.value = ''; page = 1; run(); });
        return;
      }
      results.innerHTML = `<p class="muted">${d.total} resep ditemukan</p><div class="grid">${d.items.map((r) => recipeCard(r)).join('')}</div>`;
      results.appendChild(pager(d, (n) => { page = n; run(); window.scrollTo({ top: 0 }); }));
    });
  };
  let t;
  form.q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { page = 1; run(); }, 350); });
  form.addEventListener('change', (e) => { if (e.target !== form.q) { page = 1; run(); } });
  form.addEventListener('submit', (e) => { e.preventDefault(); page = 1; run(); });
  run();
}