import { api, url, esc, params, state, loadingHtml, errorHtml, setBusy, toast } from '../app.js';

export default async function recipeForm(main) {
  const editId = params.id ? Number(params.id) : null;
  main.innerHTML = `<div class="form-page">${loadingHtml()}</div>`;
  let cats, provs, rec = null;
  try {
    [cats, provs, rec] = await Promise.all([
      api('/categories'), api('/provinces'), editId ? api(`/recipes/${editId}/edit`) : Promise.resolve(null),
    ]);
  } catch (err) {
    main.innerHTML = `<div class="form-page">${errorHtml(err.message, false)}</div>`;
    return;
  }
  const isAdmin = state.user.role === 'admin';
  const v = rec || { title: '', description: '', category_id: '', province_id: '', servings: '', cook_time_min: '', difficulty: 'sedang', ingredients: [{}, {}, {}], tools: [''], steps: [{}, {}] };

  main.innerHTML = `
  <div class="form-page">
    <p class="crumbs"><a href="${url('/kreator/resep')}">Resep saya</a></p>
    <h1>${editId ? 'Ubah resep' : 'Kirim resep baru'}</h1>
    ${isAdmin ? '<div class="notice">Resep dari akun admin langsung terbit.</div>'
      : `<div class="notice">Resep akan diperiksa admin sebelum tayang.${editId && rec.status === 'approved' ? ' Mengubah resep yang sudah tayang akan menyembunyikannya sampai disetujui lagi.' : ''}</div>`}
    <form id="rf" novalidate>
      <p class="form-error" role="alert" id="rf-err"></p>
      <section class="panel">
        <h2>Informasi utama</h2>
        <div class="field"><label for="r-title">Nama masakan</label><input class="input" id="r-title" name="title" required maxlength="150" value="${esc(v.title)}" placeholder="Contoh: Rendang Daging Sapi"></div>
        <div class="field"><label for="r-desc">Deskripsi singkat</label><textarea class="textarea" id="r-desc" name="description" maxlength="3000" placeholder="Ceritakan rasa dan asal masakan ini">${esc(v.description || '')}</textarea></div>
        <div class="row">
          <div class="field"><label for="r-cat">Kategori</label><select class="select" id="r-cat" name="category_id"><option value="">Pilih kategori</option>${cats.map((c) => `<option value="${c.id}"${Number(v.category_id) === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
          <div class="field"><label for="r-prov">Provinsi asal</label><select class="select" id="r-prov" name="province_id"><option value="">Pilih provinsi</option>${provs.map((p) => `<option value="${p.id}"${Number(v.province_id) === p.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
        </div>
        <div class="row">
          <div class="field"><label for="r-serv">Porsi</label><input class="input" id="r-serv" name="servings" type="number" min="1" max="100" value="${esc(v.servings ?? '')}"></div>
          <div class="field"><label for="r-time">Waktu memasak (menit)</label><input class="input" id="r-time" name="cook_time_min" type="number" min="1" max="2000" value="${esc(v.cook_time_min ?? '')}"></div>
          <div class="field"><label for="r-diff">Tingkat kesulitan</label><select class="select" id="r-diff" name="difficulty">${['mudah', 'sedang', 'sulit'].map((d) => `<option value="${d}"${v.difficulty === d ? ' selected' : ''}>${d[0].toUpperCase() + d.slice(1)}</option>`).join('')}</select></div>
        </div>
        <div class="field">
          <label for="r-cover">Foto masakan</label>
          ${v.cover ? `<img class="cover-preview" src="${esc(v.cover)}" alt="Foto saat ini" width="280" height="210">` : ''}
          <input class="input" id="r-cover" name="cover" type="file" accept="image/jpeg,image/png,image/webp">
          <span class="hint">JPG, PNG, atau WebP, maksimal 5 MB.${v.cover ? ' Kosongkan bila tidak ingin mengganti foto.' : ''}</span>
        </div>
      </section>

      <section class="panel">
        <h2>Bahan</h2>
        <p class="muted">Isi nama bahan. Takaran dan satuan boleh dikosongkan, misalnya untuk garam secukupnya.</p>
        <div id="ings"></div>
        <button type="button" class="btn btn--ghost btn--sm" id="add-ing">Tambah bahan</button>
      </section>

      <section class="panel">
        <h2>Alat</h2>
        <div id="tools"></div>
        <button type="button" class="btn btn--ghost btn--sm" id="add-tool">Tambah alat</button>
      </section>

      <section class="panel">
        <h2>Langkah memasak</h2>
        <div id="steps"></div>
        <button type="button" class="btn btn--ghost btn--sm" id="add-step">Tambah langkah</button>
      </section>

      <p style="margin-top:20px"><button class="btn btn--primary btn--block" type="submit" style="min-height:52px">${isAdmin ? 'Simpan dan terbitkan' : editId ? 'Simpan dan kirim ulang ke admin' : 'Kirim ke admin'}</button></p>
    </form>
  </div>`;

  const ings = main.querySelector('#ings');
  const tools = main.querySelector('#tools');
  const steps = main.querySelector('#steps');
  let uid = 0;
  const removeBtn = (label) => `<button type="button" class="icon-btn" data-remove aria-label="${esc(label)}"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>`;

  const addIng = (i = {}) => {
    const id = ++uid;
    ings.insertAdjacentHTML('beforeend', `<div class="dyn-row" data-ing>
      <div><label class="sr-only" for="ing-n-${id}">Nama bahan</label><input class="input" id="ing-n-${id}" data-k="name" maxlength="150" placeholder="Nama bahan" value="${esc(i.name || '')}"></div>
      <div><label class="sr-only" for="ing-q-${id}">Takaran</label><input class="input" id="ing-q-${id}" data-k="quantity" maxlength="40" placeholder="Takaran" value="${esc(i.quantity || '')}"></div>
      <div><label class="sr-only" for="ing-u-${id}">Satuan</label><input class="input" id="ing-u-${id}" data-k="unit" maxlength="40" placeholder="Satuan" value="${esc(i.unit || '')}"></div>
      ${removeBtn('Hapus bahan')}
    </div>`);
  };
  const addTool = (t = '') => {
    const id = ++uid;
    tools.insertAdjacentHTML('beforeend', `<div class="dyn-row dyn-row--tool" data-tool>
      <div><label class="sr-only" for="tool-${id}">Nama alat</label><input class="input" id="tool-${id}" maxlength="150" placeholder="Contoh: wajan" value="${esc(t)}"></div>
      ${removeBtn('Hapus alat')}
    </div>`);
  };
  const addStep = (s = {}) => {
    const id = ++uid;
    steps.insertAdjacentHTML('beforeend', `<div class="dyn-step" data-step data-keep="${s.image ? s.step_no : ''}">
      <span class="num" aria-hidden="true"></span>
      <div>
        <label class="sr-only" for="st-${id}">Instruksi langkah</label>
        <textarea class="textarea" id="st-${id}" maxlength="3000" style="min-height:80px" placeholder="Tuliskan apa yang dilakukan di langkah ini">${esc(s.instruction || '')}</textarea>
        ${s.image ? `<p class="hint">Foto saat ini: <a href="${esc(s.image)}" target="_blank" rel="noopener">lihat</a>. Pilih file baru untuk mengganti.</p>` : ''}
        <label class="hint" for="sti-${id}">Foto langkah (opsional)</label>
        <input class="input" id="sti-${id}" type="file" accept="image/jpeg,image/png,image/webp">
      </div>
      ${removeBtn('Hapus langkah')}
    </div>`);
    renumber();
  };
  const renumber = () => steps.querySelectorAll('[data-step]').forEach((s, i) => { s.querySelector('.num').textContent = i + 1; });

  (v.ingredients.length ? v.ingredients : [{}]).forEach(addIng);
  (v.tools.length ? v.tools : ['']).forEach(addTool);
  (v.steps.length ? v.steps : [{}]).forEach(addStep);

  main.querySelector('#add-ing').addEventListener('click', () => { addIng(); ings.lastElementChild.querySelector('input').focus(); });
  main.querySelector('#add-tool').addEventListener('click', () => { addTool(); tools.lastElementChild.querySelector('input').focus(); });
  main.querySelector('#add-step').addEventListener('click', () => { addStep(); steps.lastElementChild.querySelector('textarea').focus(); });
  main.querySelector('#rf').addEventListener('click', (e) => {
    const b = e.target.closest('[data-remove]');
    if (!b) return;
    const row = b.closest('[data-ing], [data-tool], [data-step]');
    const parent = row.parentElement;
    if (parent.children.length <= 1) {
      row.querySelectorAll('input:not([type=file]), textarea').forEach((x) => { x.value = ''; });
      return;
    }
    row.remove();
    renumber();
  });

  const form = main.querySelector('#rf');
  const err = main.querySelector('#rf-err');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    if (!form.title.value.trim()) {
      err.textContent = 'Nama masakan wajib diisi.';
      form.title.focus();
      return;
    }
    const ingData = [...ings.querySelectorAll('[data-ing]')].map((r) => Object.fromEntries([...r.querySelectorAll('[data-k]')].map((x) => [x.dataset.k, x.value.trim()]))).filter((i) => i.name);
    const toolData = [...tools.querySelectorAll('input')].map((x) => x.value.trim()).filter(Boolean);
    if (!ingData.length) {
      err.textContent = 'Tambahkan minimal satu bahan.';
      ings.querySelector('input').focus();
      return;
    }
    const fd = new FormData();
    ['title', 'description', 'category_id', 'province_id', 'servings', 'cook_time_min', 'difficulty'].forEach((k) => fd.append(k, form[k].value));
    if (form.cover.files[0]) fd.append('cover', form.cover.files[0]);
    let uploadIndex = 0;
    const stepData = [];
    steps.querySelectorAll('[data-step]').forEach((s) => {
      const text = s.querySelector('textarea').value.trim();
      if (!text) return;
      const file = s.querySelector('input[type=file]').files[0];
      const item = { instruction: text };
      if (file) {
        fd.append('step_images[]', file);
        item.upload_index = uploadIndex++;
      } else if (s.dataset.keep) {
        item.keep_image_from = Number(s.dataset.keep);
      }
      stepData.push(item);
    });
    if (!stepData.length) {
      err.textContent = 'Tambahkan minimal satu langkah memasak.';
      steps.querySelector('textarea').focus();
      return;
    }
    fd.append('ingredients', JSON.stringify(ingData));
    fd.append('tools', JSON.stringify(toolData));
    fd.append('steps', JSON.stringify(stepData));
    const btn = form.querySelector('[type="submit"]');
    setBusy(btn, true, 'Mengirim…');
    try {
      const res = await api(editId ? `/recipes/${editId}` : '/recipes', { method: 'POST', form: fd });
      toast(res.status === 'approved' ? 'Resep tersimpan dan sudah tayang.' : 'Resep terkirim. Menunggu verifikasi admin.');
      location.href = url(res.status === 'approved' ? '/resep/' + encodeURIComponent(res.slug) : '/kreator/resep');
    } catch (ex) {
      err.textContent = ex.message;
      err.scrollIntoView({ block: 'center' });
      setBusy(btn, false);
    }
  });
}
