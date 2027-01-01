import { api, url, esc, ymd, HARI, fmtDate, loadInto, emptyHtml, toast, handleError, dialog, confirmDialog } from '../app.js';

const MEAL = { sarapan: 'Sarapan', siang: 'Makan siang', malam: 'Makan malam', '': '' };

function monday(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - day);
  return x;
}

export default async function planner(main) {
  let start = monday(new Date());
  main.innerHTML = `
  <div class="container">
    <div class="page-head section__head" style="align-items:center">
      <div>
        <h1>Menu harian</h1>
        <p class="muted" style="margin:0">Rencanakan masakan per tanggal. Buka menu untuk mencentang bahan dan mulai memasak.</p>
      </div>
      <div class="week-nav">
        <button type="button" class="btn btn--ghost btn--sm" id="prev">Minggu lalu</button>
        <button type="button" class="btn btn--ghost btn--sm" id="today">Minggu ini</button>
        <button type="button" class="btn btn--ghost btn--sm" id="next">Minggu depan</button>
      </div>
    </div>
    <h2 id="range" style="font-size:1.2rem"></h2>
    <div id="week" aria-live="polite"></div>
  </div>`;
  const week = main.querySelector('#week');
  const todayStr = ymd(new Date());

  const load = () => {
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    main.querySelector('#range').textContent = `${fmtDate(start)} sampai ${fmtDate(end)}`;
    loadInto(week, () => api(`/meal-plans?from=${ymd(start)}&to=${ymd(end)}`), (items) => {
      const days = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(start);
        d.setDate(d.getDate() + i);
        days.push(d);
      }
      const grid = `<div class="week">${days.map((d) => {
        const key = ymd(d);
        const list = items.filter((m) => m.date === key);
        return `<section class="day${key === todayStr ? ' is-today' : ''}" aria-label="${HARI[d.getDay()]} ${fmtDate(d)}">
          <div class="day__date">${HARI[d.getDay()]}${key === todayStr ? ' (hari ini)' : ''}<span>${fmtDate(d)}</span></div>
          ${list.map((m) => `<div class="plan-item">
            ${m.meal_time ? `<small>${MEAL[m.meal_time]}</small>` : ''}
            <a href="${url('/menu/' + m.id)}">${esc(m.recipe.title)}</a>
            <div class="progress" aria-hidden="true"><span style="width:${m.total ? (m.checked / m.total) * 100 : 0}%"></span></div>
            <small>${m.checked} dari ${m.total} bahan dan alat siap</small>
            <div class="plan-item__tools">
              <button type="button" class="linklike" data-move="${m.id}" data-date="${m.date}" data-time="${m.meal_time}">Pindah</button>
              <button type="button" class="linklike" data-del="${m.id}" data-title="${esc(m.recipe.title)}">Hapus</button>
            </div>
          </div>`).join('')}
        </section>`;
      }).join('')}</div>`;
      week.innerHTML = (items.length ? '' : emptyHtml('Minggu ini belum ada menu', 'Buka resep yang kamu suka lalu tekan Tambah ke menu.', `<a class="btn btn--primary" href="${url('/resep')}">Cari resep</a>`) + '<div style="height:16px"></div>') + grid;
    });
  };

  week.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.dataset.del) {
      if (!(await confirmDialog('Hapus dari menu?', `"${t.dataset.title}" akan dihapus dari menu harian beserta checklist-nya.`, 'Hapus'))) return;
      try {
        await api('/meal-plans/' + t.dataset.del, { method: 'DELETE' });
        toast('Menu dihapus.');
        load();
      } catch (err) { handleError(err); }
    } else if (t.dataset.move) {
      const v = await dialog({
        title: 'Pindahkan menu',
        fields: `<div class="field"><label for="d-date">Tanggal baru</label><input class="input" type="date" id="d-date" name="date" required value="${t.dataset.date}"></div>
          <div class="field"><label for="d-time">Waktu makan</label><select class="select" id="d-time" name="meal_time">
          ${Object.entries(MEAL).map(([k, l]) => `<option value="${k}"${k === t.dataset.time ? ' selected' : ''}>${l || 'Tidak ditentukan'}</option>`).join('')}</select></div>`,
        submitLabel: 'Pindahkan',
      });
      if (!v) return;
      try {
        await api('/meal-plans/' + t.dataset.move, { method: 'PUT', body: v });
        toast('Menu dipindahkan.');
        load();
      } catch (err) { handleError(err); }
    }
  });

  main.querySelector('#prev').addEventListener('click', () => { start.setDate(start.getDate() - 7); load(); });
  main.querySelector('#next').addEventListener('click', () => { start.setDate(start.getDate() + 7); load(); });
  main.querySelector('#today').addEventListener('click', () => { start = monday(new Date()); load(); });
  load();
}
