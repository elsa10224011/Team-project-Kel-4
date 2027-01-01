import {
  api, url, esc, state, params, avatar, dishPlaceholder, recipeCard, minutes, timeAgo, ymd,
  loadingHtml, errorHtml, emptyHtml, toast, handleError, requireLoginThen, dialog, confirmDialog,
  followToggle, setBusy, ApiError, ICON, shortCount,
} from '../app.js';

const DIFF = { mudah: 'Mudah', sedang: 'Sedang', sulit: 'Sulit' };

export function addToMenuDialog(recipe) {
  if (!state.user) return requireLoginThen();
  return dialog({
    title: 'Tambah ke menu harian',
    body: `Pilih tanggal memasak untuk <b>${esc(recipe.title)}</b>.`,
    fields: `<div class="field"><label for="d-date">Tanggal</label><input class="input" type="date" id="d-date" name="date" required value="${ymd(new Date())}"></div>
      <div class="field"><label for="d-time">Waktu makan (opsional)</label><select class="select" id="d-time" name="meal_time">
        <option value="">Tidak ditentukan</option><option value="sarapan">Sarapan</option><option value="siang">Makan siang</option><option value="malam">Makan malam</option></select></div>`,
    submitLabel: 'Tambahkan ke menu',
  }).then(async (v) => {
    if (!v) return;
    try {
      await api('/meal-plans', { method: 'POST', body: { recipe_id: recipe.id, date: v.date, meal_time: v.meal_time } });
      toast('Resep masuk ke menu harian.');
    } catch (err) { handleError(err); }
  });
}

export function reportDialog(type, id) {
  if (!state.user) return requireLoginThen();
  dialog({
    title: type === 'recipe' ? 'Laporkan resep' : 'Laporkan komentar',
    fields: '<div class="field"><label for="d-reason">Alasan</label><textarea class="textarea" id="d-reason" name="reason" required maxlength="500" placeholder="Contoh: resep menyalin dari situs lain"></textarea></div>',
    submitLabel: 'Kirim laporan',
  }).then(async (v) => {
    if (!v) return;
    try {
      await api('/reports', { method: 'POST', body: { target_type: type, target_id: id, reason: v.reason } });
      toast('Laporan terkirim ke admin.');
    } catch (err) { handleError(err); }
  });
}

export default async function recipePage(main) {
  main.innerHTML = `<div class="container">${loadingHtml('Memuat resep…')}</div>`;
  let r;
  try {
    r = await api('/recipes/' + encodeURIComponent(params.slug));
  } catch (err) {
    main.innerHTML = `<div class="container section">${err instanceof ApiError && err.status === 404
      ? emptyHtml('Resep tidak ditemukan', 'Resep ini mungkin sudah dihapus atau belum disetujui admin.', `<a class="btn btn--primary" href="${url('/resep')}">Lihat resep lain</a>`)
      : errorHtml(err.message, false)}</div>`;
    return;
  }
  document.title = `${r.title} · Narasa`;
  const me = state.user;
  const canEdit = me && (r.me.is_owner || me.role === 'admin');

  main.innerHTML = `
  <div class="container">
    ${r.status !== 'approved' ? `<div class="notice ${r.status === 'rejected' ? 'notice--danger' : 'notice--warn'}" style="margin-top:20px">
      ${r.status === 'pending' ? 'Resep ini menunggu verifikasi admin dan belum terlihat oleh pengguna lain.' : 'Resep ini ditolak admin. Catatan: ' + esc(r.reject_note || '-')}
    </div>` : ''}
    <section class="recipe-head">
      <div>
        <p class="crumbs"><a href="${url('/resep')}">Resep</a>${r.category ? ` / <a href="${url('/resep?category=' + r.category_id)}">${esc(r.category)}</a>` : ''}</p>
        <h1>${esc(r.title)}</h1>
        <div class="facts">
          ${r.province ? `<span>Asal <b>${esc(r.province)}</b></span>` : ''}
          ${r.cook_time ? `<span>Waktu <b>${minutes(r.cook_time)}</b></span>` : ''}
          ${r.servings ? `<span>Porsi <b>${r.servings}</b></span>` : ''}
          <span>Tingkat <b>${DIFF[r.difficulty] || esc(r.difficulty)}</b></span>
          <span id="avg">${r.rating_count ? `Rating <b>${r.rating.toFixed(1)}</b> dari ${r.rating_count} penilaian` : 'Belum ada rating'}</span>
        </div>
        ${r.description ? `<p>${esc(r.description)}</p>` : ''}
        <div class="author-row">
          ${avatar(r.author)}
          <div><a href="${url('/u/' + encodeURIComponent(r.author.username))}">${esc(r.author.name)}</a><br><span class="muted" id="author-f">${r.author.followers} pengikut</span></div>
          ${r.me.is_owner ? '' : `<button type="button" id="follow" class="btn ${r.me.following ? 'btn--ghost' : 'btn--primary'} btn--sm" aria-pressed="${r.me.following}" data-following="${r.me.following ? '1' : ''}">${r.me.following ? 'Diikuti' : 'Ikuti'}</button>`}
        </div>
        <div class="actions">
          ${r.status === 'approved' ? `<a class="btn btn--primary" href="${url('/resep/' + encodeURIComponent(r.slug) + '/masak')}">Mulai memasak</a>
          <button type="button" class="btn btn--ghost" id="to-menu">Tambah ke menu</button>
          <button type="button" class="btn btn--ghost" id="save" aria-pressed="${r.me.saved}">${r.me.saved ? 'Tersimpan' : 'Simpan'}</button>
          <button type="button" class="act" id="like" aria-pressed="${r.me.liked ? 'true' : 'false'}" aria-label="${r.me.liked ? 'Batal suka' : 'Suka'}">${ICON.heart}<span>${shortCount(r.likes)}</span></button>` : ''}
          ${canEdit ? `<a class="btn btn--ghost" href="${url('/kreator/resep/' + r.id + '/ubah')}">Ubah resep</a>` : ''}
          ${r.status === 'approved' && !r.me.is_owner ? '<button type="button" class="linklike" id="report">Laporkan</button>' : ''}
        </div>
      </div>
      <div class="recipe-head__media">${r.cover ? `<img src="${esc(r.cover)}" alt="Foto ${esc(r.title)}" width="800" height="600" fetchpriority="high">` : dishPlaceholder(r.title)}</div>
    </section>

    <div class="recipe-body">
      <aside class="panel--sticky">
        <div class="panel">
          <h2>Bahan</h2>
          <ul class="ing-list">${r.ingredients.map((i) => `<li><span class="ing-qty">${esc([i.quantity, i.unit].filter(Boolean).join(' ')) || '·'}</span><span>${esc(i.name)}</span></li>`).join('')}</ul>
        </div>
        ${r.tools.length ? `<div class="panel"><h2>Alat</h2><ul class="ing-list">${r.tools.map((t) => `<li>${esc(t.name)}</li>`).join('')}</ul></div>` : ''}
      </aside>
      <div>
        <div class="panel">
          <h2>Langkah memasak</h2>
          <ol class="steps">${r.steps.map((s) => `<li class="step"><span class="step__num" aria-hidden="true">${s.step_no}</span><div><span class="sr-only">Langkah ${s.step_no}. </span>${esc(s.instruction)}${s.image ? `<img src="${esc(s.image)}" alt="Foto langkah ${s.step_no}" width="480" height="320" loading="lazy">` : ''}</div></li>`).join('')}</ol>
        </div>
        ${r.status === 'approved' ? `
        <div class="panel" id="nilai">
          <h2>Beri rating</h2>
          ${me ? `<div class="rating-pick" role="radiogroup" aria-label="Rating 1 sampai 5">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" aria-checked="${r.me.rating === n}" aria-label="${n} bintang" data-score="${n}" class="${n <= r.me.rating ? 'is-on' : ''}">★</button>`).join('')}</div>
          <p class="muted" id="my-rating">${r.me.rating ? `Rating kamu: ${r.me.rating} bintang. Klik bintang lain untuk mengubah.` : 'Sudah mencoba resep ini? Pilih 1 sampai 5 bintang.'}</p>`
          : `<p><a href="${url('/login?next=' + encodeURIComponent(location.pathname))}">Masuk</a> untuk memberi rating dan komentar.</p>`}
        </div>
        <div class="panel" id="komentar">
          <h2>Komentar</h2>
          ${me ? `<form id="c-form">
            <div class="field"><label for="c-body">Tulis komentar</label><textarea class="textarea" id="c-body" name="body" required maxlength="2000" placeholder="Bagikan hasil masakanmu, tips, atau pertanyaan"></textarea></div>
            <button class="btn btn--primary" type="submit">Kirim komentar</button>
          </form>` : ''}
          <div id="c-list"></div>
        </div>` : ''}
      </div>
    </div>

    ${r.next.length ? `<section class="section" aria-labelledby="h-next"><h2 id="h-next">Resep selanjutnya</h2><div class="grid grid--4">${r.next.map((x) => recipeCard(x)).join('')}</div></section>` : ''}
  </div>`;

  main.querySelector('#follow')?.addEventListener('click', async (e) => {
    const b = e.currentTarget;
    const res = await followToggle(b, r.author.id, !!b.dataset.following);
    if (res) main.querySelector('#author-f').textContent = `${res.followers} pengikut`;
  });
  main.querySelector('#to-menu')?.addEventListener('click', () => addToMenuDialog(r));
  main.querySelector('#like')?.addEventListener('click', async (e) => {
    if (!me) return requireLoginThen();
    const b = e.currentTarget;
    const on = b.getAttribute('aria-pressed') === 'true';
    b.disabled = true;
    try {
      const res = await api(`/recipes/${r.id}/like`, { method: on ? 'DELETE' : 'POST' });
      b.setAttribute('aria-pressed', String(res.liked));
      b.setAttribute('aria-label', res.liked ? 'Batal suka' : 'Suka');
      b.querySelector('span').textContent = shortCount(res.likes);
      if (res.liked) { b.classList.remove('is-pop'); void b.offsetWidth; b.classList.add('is-pop'); }
    } catch (err) { handleError(err); }
    b.disabled = false;
  });
  main.querySelector('#report')?.addEventListener('click', () => reportDialog('recipe', r.id));
  main.querySelector('#save')?.addEventListener('click', async (e) => {
    if (!me) return requireLoginThen();
    const b = e.currentTarget;
    const saved = b.getAttribute('aria-pressed') === 'true';
    b.disabled = true;
    try {
      await api(`/recipes/${r.id}/save`, { method: saved ? 'DELETE' : 'POST' });
      b.setAttribute('aria-pressed', String(!saved));
      b.textContent = saved ? 'Simpan' : 'Tersimpan';
      toast(saved ? 'Resep dihapus dari simpanan.' : 'Resep disimpan ke profilmu.');
    } catch (err) { handleError(err); }
    b.disabled = false;
  });

  const pick = main.querySelector('.rating-pick');
  pick?.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-score]');
    if (!b) return;
    const score = Number(b.dataset.score);
    try {
      const res = await api(`/recipes/${r.id}/rating`, { method: 'PUT', body: { score } });
      pick.querySelectorAll('[data-score]').forEach((x) => {
        const n = Number(x.dataset.score);
        x.classList.toggle('is-on', n <= score);
        x.setAttribute('aria-checked', String(n === score));
      });
      main.querySelector('#my-rating').textContent = `Rating kamu: ${score} bintang. Klik bintang lain untuk mengubah.`;
      main.querySelector('#avg').innerHTML = `Rating <b>${res.rating.toFixed(1)}</b> dari ${res.rating_count} penilaian`;
      toast('Rating tersimpan.');
    } catch (err) { handleError(err); }
  });

  if (r.status === 'approved') initComments(main, r);
}

function initComments(main, r) {
  const list = main.querySelector('#c-list');
  const me = state.user;
  let comments = [];

  const one = (c) => `
    <div class="comment" id="komentar-${c.id}">
      ${avatar(c.user)}
      <div>
        <div class="comment__head"><a href="${url('/u/' + encodeURIComponent(c.user.username))}">${esc(c.user.name)}</a><span class="muted">${timeAgo(c.created_at)}</span></div>
        <p class="comment__body">${esc(c.body)}</p>
        <div class="comment__tools">
          ${me ? `<button type="button" class="linklike" data-reply="${c.parent_id || c.id}" data-name="${esc(c.user.name)}">Balas</button>` : ''}
          ${me && me.id === c.user.id ? `<button type="button" class="linklike" data-edit="${c.id}">Ubah</button><button type="button" class="linklike" data-del="${c.id}">Hapus</button>` : ''}
          ${me && me.id !== c.user.id ? `<button type="button" class="linklike" data-report="${c.id}">Laporkan</button>` : ''}
        </div>
        ${c.parent_id ? '' : `<div class="replies" data-replies="${c.id}"${comments.some((x) => x.parent_id === c.id) ? '' : ' hidden'}>${comments.filter((x) => x.parent_id === c.id).map(one).join('')}</div>`}
      </div>
    </div>`;

  const render = () => {
    const roots = comments.filter((c) => !c.parent_id);
    list.innerHTML = roots.length
      ? `<div class="comments">${roots.map(one).join('')}</div>`
      : `<p class="muted" style="margin-top:16px">Belum ada komentar. ${me ? 'Jadilah yang pertama berbagi hasil masakanmu.' : ''}</p>`;
  };

  const load = async () => {
    list.innerHTML = loadingHtml('Memuat komentar…');
    try {
      comments = await api(`/recipes/${r.id}/comments`);
      render();
      if (location.hash.startsWith('#komentar-')) document.querySelector(location.hash)?.scrollIntoView();
    } catch (err) {
      list.innerHTML = errorHtml(err.message);
      list.querySelector('[data-retry]').addEventListener('click', load);
    }
  };
  load();

  const form = main.querySelector('#c-form');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('[type="submit"]');
    if (!form.body.value.trim()) return form.body.focus();
    setBusy(btn, true, 'Mengirim…');
    try {
      const c = await api(`/recipes/${r.id}/comments`, { method: 'POST', body: { body: form.body.value } });
      comments.push(c);
      form.reset();
      render();
      toast('Komentar terkirim.');
    } catch (err) { handleError(err); }
    setBusy(btn, false);
  });

  list.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.dataset.reply) {
      const v = await dialog({
        title: `Balas ${t.dataset.name}`,
        fields: '<div class="field"><label for="d-reply">Balasan</label><textarea class="textarea" id="d-reply" name="body" required maxlength="2000"></textarea></div>',
        submitLabel: 'Kirim balasan',
      });
      if (!v) return;
      try {
        const c = await api(`/recipes/${r.id}/comments`, { method: 'POST', body: { body: v.body, parent_id: Number(t.dataset.reply) } });
        comments.push(c);
        render();
        toast('Balasan terkirim.');
      } catch (err) { handleError(err); }
    } else if (t.dataset.edit) {
      const c = comments.find((x) => x.id === Number(t.dataset.edit));
      const v = await dialog({
        title: 'Ubah komentar',
        fields: `<div class="field"><label for="d-edit">Komentar</label><textarea class="textarea" id="d-edit" name="body" required maxlength="2000">${esc(c.body)}</textarea></div>`,
      });
      if (!v) return;
      try {
        await api(`/comments/${c.id}`, { method: 'PUT', body: { body: v.body } });
        c.body = v.body.trim();
        render();
        toast('Komentar diperbarui.');
      } catch (err) { handleError(err); }
    } else if (t.dataset.del) {
      if (!(await confirmDialog('Hapus komentar?', 'Balasan di bawah komentar ini ikut terhapus.', 'Hapus'))) return;
      try {
        await api(`/comments/${t.dataset.del}`, { method: 'DELETE' });
        const id = Number(t.dataset.del);
        comments = comments.filter((x) => x.id !== id && x.parent_id !== id);
        render();
        toast('Komentar dihapus.');
      } catch (err) { handleError(err); }
    } else if (t.dataset.report) {
      reportDialog('comment', Number(t.dataset.report));
    }
  });
}
