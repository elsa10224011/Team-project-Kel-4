import { api, url, esc, params, fmtDate, loadingHtml, errorHtml, handleError, minutes, state } from '../app.js';

export default async function cook(main, page) {
  main.innerHTML = `<div class="cook">${loadingHtml('Menyiapkan dapur…')}</div>`;
  let plan = null;
  let r;
  try {
    if (page === 'plan') {
      plan = await api('/meal-plans/' + params.id);
      r = await api('/recipes/' + encodeURIComponent(plan.recipe.slug));
    } else {
      r = await api('/recipes/' + encodeURIComponent(params.slug));
    }
  } catch (err) {
    main.innerHTML = `<div class="cook">${errorHtml(err.message, false)}<p><a href="${url('/menu')}">Kembali ke menu harian</a></p></div>`;
    return;
  }
  document.title = `Masak ${r.title} · Narasa`;
  const checked = new Set(plan ? plan.checked : []);
  const total = r.ingredients.length + r.tools.length;

  const item = (type, it, label) => {
    const key = `${type}:${it.id}`;
    return `<li><label class="check"><input type="checkbox" data-type="${type}" data-id="${it.id}" ${checked.has(key) ? 'checked' : ''}><span>${label}</span></label></li>`;
  };

  main.innerHTML = `
  <div class="cook">
    <p class="crumbs"><a href="${url(plan ? '/menu' : '/resep/' + encodeURIComponent(r.slug))}">${plan ? 'Menu harian' : 'Kembali ke resep'}</a></p>
    <h1>${esc(r.title)}</h1>
    <p class="muted">${plan ? `Dijadwalkan ${fmtDate(plan.date)}${plan.meal_time ? ', ' + esc(plan.meal_time) : ''}. ` : ''}${r.cook_time ? 'Perkiraan waktu ' + minutes(r.cook_time) + '.' : ''}</p>

    <section id="prep" aria-labelledby="h-prep">
      <h2 id="h-prep">Persiapan</h2>
      <p class="muted">${plan ? 'Centang bahan dan alat yang sudah siap. Tanda centang tersimpan untuk menu ini.' : 'Centang bahan dan alat yang sudah siap. Tambahkan resep ke menu harian agar tanda centang tersimpan.'}</p>
      <div class="progress" aria-hidden="true"><span id="bar" style="width:0%"></span></div>
      <p id="count" class="muted" aria-live="polite"></p>
      <div class="row">
        <div class="panel"><h3>Bahan</h3><ul class="checklist">${r.ingredients.map((i) => item('ingredient', i, `<b>${esc([i.quantity, i.unit].filter(Boolean).join(' '))}</b> ${esc(i.name)}`)).join('')}</ul></div>
        ${r.tools.length ? `<div class="panel"><h3>Alat</h3><ul class="checklist">${r.tools.map((t) => item('tool', t, esc(t.name))).join('')}</ul></div>` : ''}
      </div>
      <p style="margin-top:20px"><button type="button" class="btn btn--primary btn--block" id="start" style="min-height:56px">Mulai memasak (${r.steps.length} langkah)</button></p>
    </section>

    <section id="steps" aria-labelledby="h-steps" hidden>
      <h2 id="h-steps">Langkah memasak</h2>
      <div class="progress" aria-hidden="true"><span id="sbar"></span></div>
      <div class="cook__step" aria-live="polite">
        <p class="muted" id="s-of"></p>
        <div class="cook__num" id="s-num" aria-hidden="true"></div>
        <p class="cook__text" id="s-text"></p>
        <div id="s-img"></div>
      </div>
      <div class="cook__nav">
        <button type="button" class="btn btn--ghost" id="prev">Langkah sebelumnya</button>
        <button type="button" class="btn btn--primary" id="next">Langkah berikutnya</button>
      </div>
      <p class="muted" style="margin-top:12px">Tombol panah kiri dan kanan di keyboard juga bisa dipakai.</p>
      <p><button type="button" class="linklike" id="back-prep">Kembali ke persiapan</button></p>
    </section>

    <section id="done" hidden class="cook__step" aria-labelledby="h-done">
      <h2 id="h-done">Selesai. Selamat menikmati!</h2>
      <p>Resep ini sudah ditandai sebagai pernah kamu coba. Bagikan rating dan foto hasil masakanmu supaya pemula lain terbantu.</p>
      <div class="actions">
        <a class="btn btn--primary" href="${url('/resep/' + encodeURIComponent(r.slug) + '#nilai')}">Beri rating dan upload foto</a>
        <button type="button" class="btn btn--ghost" id="again">Ulangi dari langkah 1</button>
      </div>
    </section>
  </div>`;

  const updateCount = () => {
    const n = main.querySelectorAll('#prep input:checked').length;
    main.querySelector('#bar').style.width = total ? `${(n / total) * 100}%` : '0%';
    main.querySelector('#count').textContent = `${n} dari ${total} siap`;
  };
  updateCount();

  main.querySelector('#prep').addEventListener('change', async (e) => {
    const cb = e.target;
    if (!cb.matches('input[type="checkbox"]')) return;
    updateCount();
    if (!plan) return;
    try {
      await api(`/meal-plans/${plan.id}/checks`, { method: 'PUT', body: { item_type: cb.dataset.type, item_id: Number(cb.dataset.id), checked: cb.checked } });
    } catch (err) {
      cb.checked = !cb.checked;
      updateCount();
      handleError(err);
    }
  });

  let i = 0;
  let wakeLock = null;
  const keepAwake = async () => {
    try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch { /* tidak didukung */ }
  };
  const show = (idx) => {
    i = idx;
    const s = r.steps[i];
    main.querySelector('#s-of').textContent = `Langkah ${i + 1} dari ${r.steps.length}`;
    main.querySelector('#s-num').textContent = s.step_no;
    main.querySelector('#s-text').textContent = s.instruction;
    main.querySelector('#s-img').innerHTML = s.image ? `<img src="${esc(s.image)}" alt="Foto langkah ${s.step_no}" width="640" height="420" style="border-radius:10px;margin-top:12px">` : '';
    main.querySelector('#sbar').style.width = `${((i + 1) / r.steps.length) * 100}%`;
    main.querySelector('#prev').disabled = i === 0;
    main.querySelector('#next').textContent = i === r.steps.length - 1 ? 'Selesai memasak' : 'Langkah berikutnya';
  };
  const sections = (name) => ['prep', 'steps', 'done'].forEach((s) => { main.querySelector('#' + s).hidden = s !== name; });
  const startCooking = () => { sections('steps'); show(0); keepAwake(); main.querySelector('#next').focus(); };

  main.querySelector('#start').addEventListener('click', startCooking);
  main.querySelector('#again').addEventListener('click', startCooking);
  main.querySelector('#back-prep').addEventListener('click', () => { sections('prep'); main.querySelector('#start').focus(); });
  main.querySelector('#prev').addEventListener('click', () => i > 0 && show(i - 1));
  main.querySelector('#next').addEventListener('click', () => {
    if (i < r.steps.length - 1) return show(i + 1);
    sections('done');
    wakeLock?.release().catch(() => {});
    // Selesai memasak berarti sudah mencoba: rating dan komentar langsung terbuka.
    if (state.user && r.status === 'approved') api(`/recipes/${r.id}/tried`, { method: 'POST' }).catch(() => {});
    main.querySelector('#h-done').focus?.();
  });
  document.addEventListener('keydown', (e) => {
    if (main.querySelector('#steps').hidden || e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowRight') main.querySelector('#next').click();
    if (e.key === 'ArrowLeft' && i > 0) show(i - 1);
  });
}
