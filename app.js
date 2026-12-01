'use strict';
/* Інтерфейс планшета (горизонтальний екран, стиль 1С) */
function h(tag, a, ...ch) {
  const e = document.createElement(tag); let val;
  for (const k in (a || {})) {
    const v = a[k];
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') val = v; else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of ch.flat(9)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(c)); }
  if (val !== undefined) e.value = val; return e;
}
function toast(m) { const t = h('div', { id: 'toast' }, m); document.body.append(t); setTimeout(() => t.remove(), 3200); }
function modal(title, body, btns, opt) {
  opt = opt || {}; btns = btns || [{ t: 'Закрити' }];
  const ov = h('div', { class: 'ov' }), close = () => ov.remove();
  const box = h('div', { class: 'modal' + (opt.wide ? ' wide' : '') }, h('div', { class: 'mh' }, h('img', { src: 'logo.png', class: 'mlogo' }), h('b', {}, title)), h('div', { class: 'mb' }, body),
    h('div', { class: 'mf' }, btns.map(b => h('button', { class: (b.p ? 'pri ' : '') + (b.d ? 'dng' : ''), onclick: async () => { try { if (b.fn && (await b.fn()) === false) return; } catch (e) { toast(e.message); return; } close(); } }, b.t))));
  ov.append(box); document.body.append(ov); return close;
}
const confirmP = (msg, ok) => new Promise(res => { let done = false; const fin = v => { if (!done) { done = true; res(v); } };
  const c = modal('SioТорг', h('p', {}, msg), [{ t: 'Скасувати', fn: () => fin(false) }, { t: ok || 'Так', p: 1, fn: () => fin(true) }]); });
const pickP = (title, items) => new Promise(res => { let cl; cl = modal(title, h('div', {}, items.map(i => h('button', { style: 'display:block;width:100%;margin-bottom:6px;text-align:left', onclick: () => { cl(); res(i); } }, i))), [{ t: 'Скасувати', fn: () => res(null) }]); });
function ask1(title, label, val, type) { return new Promise(res => { const i = h('input', { type: type || 'text', value: val == null ? '' : val }); modal(title, h('label', { class: 'f' }, h('span', {}, label), i), [{ t: 'Скасувати', fn: () => res(null) }, { t: 'OK', p: 1, fn: () => res(i.value.trim()) }]); }); }

function FB() {
  const g = {};
  return {
    g, add(key, label, type, val, opts, cls) {
      let e;
      if (type === 'select') { e = h('select', {}, (opts || []).map(o => Array.isArray(o) ? h('option', { value: o[0] }, o[1]) : h('option', { value: o }, o))); e.value = val == null ? '' : val; }
      else if (type === 'area') { e = h('textarea', { rows: opts || 3 }); e.value = val || ''; }
      else if (type === 'check') { e = h('input', { type: 'checkbox' }); e.checked = !!val; }
      else e = h('input', { type: type === 'number' ? 'number' : type || 'text', step: type === 'number' ? 'any' : null, value: val == null ? '' : val });
      g[key] = e; return h('label', { class: 'f ' + (cls || '') }, h('span', {}, label), e);
    },
    v(k) { const e = g[k]; return e.type === 'checkbox' ? e.checked : e.type === 'number' ? (parseFloat(e.value) || 0) : e.value.trim(); }
  };
}
const table = (heads, rows) => h('table', { class: 't' }, h('thead', {}, h('tr', {}, heads.map(x => h('th', {}, x)))),
  h('tbody', {}, rows.map(r => h('tr', { onclick: r.fn || null, style: r.bg ? 'background:' + r.bg : null }, r.c.map(c => h('td', { class: typeof c === 'number' ? 'r' : '' }, typeof c === 'number' ? fm(c) : c))))));
const clientOpts = (none) => [...(none ? [['0', 'Роздрібний покупець']] : []), ...S.clients.map(c => [String(c.id), c.name + (c.phone ? ' ' + c.phone : '')])];

/* ---- друк із попереднім переглядом ---- */
function previewPrint(docs) {
  const W = +S.settings.width || 384, imgs = docs.map(d => renderReceipt(d.lines, W));
  const body = h('div', { class: 'prev' }, imgs.map((u, i) => h('div', {}, h('b', {}, (i + 1) + '. ' + docs[i].title), h('br'), h('img', { src: u, style: 'width:' + Math.min(W, 340) + 'px' }))));
  const tgt = S.settings.targetLabel ? 'у «' + S.settings.targetLabel + '»' : 'через вікно вибору програми';
  modal('Друк чеків — ' + docs.length + ' шт.', h('div', {}, h('p', {}, 'Чеки відправляться ' + tgt + (S.settings.mode === 'seq' ? ' по черзі.' : ' разом.')), body),
    [{ t: 'Закрити' }, { t: 'Друкувати', p: 1, fn: async () => { await printDocs(docs); } }], { wide: true });
}
function fiscalDialog(cb) {
  const f = FB(), s = S.settings;
  modal('Фіскальні дані ПРРО (необов\'язково)', h('div', {}, h('div', { class: 'note' }, 'Якщо чек вже пробито через ПРРО (Checkbox тощо) — внесіть його реквізити, вони надрукуються на чеку з QR. Якщо ні — залиште порожнім: буде надруковано товарний чек (не фіскальний).'),
    f.add('no', 'Номер фіскального чека', 'text', ''), f.add('fn', 'Фіскальний номер ПРРО', 'text', ''), f.add('url', 'Посилання на чек для QR', 'text', '')),
    [{ t: 'Скасувати' }, { t: 'Далі', p: 1, fn: () => cb({ no: f.v('no'), fn: f.v('fn'), url: f.v('url') }) }]);
}

/* ================= РМК ================= */
function vPos(root) {
  let cart = [], q = '', cid = 0, disc = 0, method = 'Готівка';
  const grid = h('div', { class: 'grid' }), cartBox = h('div', { class: 'cart' }), tot = h('div', { class: 'total' });
  const discIn = h('input', { type: 'number', value: 0, style: 'width:90px', oninput: e => { disc = Math.min(100, +e.target.value || 0); draw(); } });
  const cl = h('select', { onchange: e => { cid = +e.target.value; disc = (client(cid) || {}).discount || 0; discIn.value = disc; draw(); } }, clientOpts(1).map(o => h('option', { value: o[0] }, o[1])));
  const meth = h('select', { onchange: e => method = e.target.value }, h('option', {}, 'Готівка'), h('option', {}, 'Картка'));
  const search = h('input', { placeholder: 'Штрихкод / артикул / IMEI / назва', style: 'font-size:18px', oninput: e => { q = e.target.value; drawList(); }, onkeydown: e => { if (e.key === 'Enter') enter(); } });
  async function add(p, sn) {
    if (p.track) {
      const used = cart.map(c => c.sn), free = p.serials.filter(s => s.st === 'in' && !used.includes(s.sn)).map(s => s.sn);
      if (!free.length) return toast('Немає вільних IMEI/SN');
      if (!sn) { sn = await pickP('IMEI / SN — ' + p.name, free); if (!sn) return; } else if (!free.includes(sn)) return toast('Цей номер недоступний');
      cart.push({ pid: p.id, name: p.name, sn, qty: 1, price: p.sell, cost: p.buy, uktzed: p.uktzed || '', warr: p.warr });
    } else {
      const c = cart.find(x => x.pid === p.id && !x.sn), have = c ? c.qty : 0;
      if (have + 1 > p.qty) return toast('Недостатньо на складі');
      if (c) c.qty++; else cart.push({ pid: p.id, name: p.name, sn: '', qty: 1, price: p.sell, cost: p.buy, uktzed: p.uktzed || '', warr: p.warr });
    }
    draw();
  }
  function enter() {
    const t = q.trim(); if (!t) return;
    let p = S.products.find(x => x.barcode === t || x.sku === t);
    if (p) { add(p); search.value = q = ''; return drawList(); }
    p = S.products.find(x => x.track && x.serials.some(s => s.sn === t && s.st === 'in'));
    if (p) { add(p, t); search.value = q = ''; drawList(); }
  }
  function drawList() {
    const t = q.trim().toLowerCase();
    grid.replaceChildren(...S.products.filter(p => !t || (p.name + ' ' + p.sku + ' ' + p.barcode).toLowerCase().includes(t)).map(p =>
      h('div', { class: 'tile', onclick: () => add(p) }, h('b', {}, p.name), h('small', {}, fm(p.sell) + ' ₴ · зал. ' + inStock(p) + (p.track ? ' · IMEI' : '')))));
  }
  function draw() {
    cartBox.replaceChildren(table(['Товар', 'IMEI/SN', 'К-сть', 'Ціна', 'Сума', ''], cart.map((c, i) => ({
      c: [c.name, c.sn, c.sn ? '1' : h('span', {}, h('button', { onclick: ev => { ev.stopPropagation(); if (c.qty > 1) { c.qty--; draw(); } } }, '−'), ' ' + c.qty + ' ', h('button', { onclick: ev => { ev.stopPropagation(); const p = S.products.find(x => x.id === c.pid); if (c.qty + 1 > p.qty) return toast('Недостатньо на складі'); c.qty++; draw(); } }, '+')),
        h('a', { onclick: async () => { const v = await ask1('Ціна', 'Ціна за одиницю, ₴', c.price, 'number'); if (v !== null) { c.price = +v || 0; draw(); } } }, fm(c.price)), c.qty * c.price, h('button', { class: 'dng', onclick: () => { cart.splice(i, 1); draw(); } }, '×')]
    }))));
    tot.textContent = fm(cart.reduce((a, c) => a + c.qty * c.price, 0) * (1 - disc / 100)) + ' ₴';
  }
  function checkout() {
    if (!cart.length) return toast('Кошик порожній');
    fiscalDialog(fis => {
      const sale = makeSale(cart, cid, disc, method, fis); cart = []; draw(); drawList(); previewPrint(saleDocs(sale));
    });
  }
  function retDlg() {
    const i = h('input', { placeholder: 'IMEI / SN' }), out = h('div', {});
    i.addEventListener('keydown', e => { if (e.key === 'Enter') find(); });
    function find() {
      const sn = i.value.trim(); let s = null, it = null;
      S.sales.forEach(x => x.items.forEach(y => { if (y.sn === sn) { s = x; it = y; } }));
      const reps = S.repairs.filter(r => r.imei === sn);
      out.replaceChildren(it ? h('p', {}, `Чек №${s.id} від ${fdt(s.dt)}, ${clientName(s.clientId)}: ${it.name}, ${fm(it.price)} ₴${it.ret ? ' — ПОВЕРНУТО' : ''}`) : h('p', {}, 'Продаж не знайдено'),
        ...reps.map(r => h('p', {}, `Ремонт ${r.no}: ${r.problem} (${r.status})`)));
    }
    modal('Гарантія / повернення за IMEI', h('div', {}, i, h('div', { class: 'bar', style: 'margin-top:8px' }, h('button', { onclick: find }, 'Знайти')), out),
      [{ t: 'Закрити' }, { t: 'Оформити повернення', d: 1, fn: async () => { const sn = i.value.trim(); if (!await confirmP('Повернути товар на склад і повернути кошти?')) return false; toast('Повернення: ' + fm(returnSn(sn)) + ' ₴'); drawList(); } }]);
  }
  root.append(h('div', { class: 'two' }, h('div', { class: 'col' }, search, grid),
    h('div', { class: 'col' }, h('div', { class: 'bar' }, cl, h('span', {}, 'Знижка %'), discIn, meth), cartBox, tot,
      h('div', { class: 'bar' }, h('button', { onclick: retDlg }, 'Повернення / гарантія'), h('span', { class: 'sp' }), h('button', { class: 'pri', style: 'min-height:56px;font-size:18px', onclick: checkout }, 'Провести і друкувати 2 чеки')))));
  drawList(); draw();
}

/* ================= Товари / запчастини ================= */
function vProducts(root) {
  const rows = () => S.products.map(p => ({ bg: inStock(p) <= 0 ? '#FFD6D6' : null, fn: () => editProduct(p), c: [p.name, p.sku, p.barcode, inStock(p), p.buy, p.sell, p.sell > 0 ? Math.round((p.sell - p.buy) * 1000 / p.sell) / 10 + '%' : '', p.track ? 'так' : ''] }));
  const draw = () => { box.replaceChildren(table(['Назва', 'Артикул', 'Штрихкод', 'Залишок', 'Закупівля', 'Ціна', 'Маржа', 'IMEI'], rows())); };
  const box = h('div', {});
  function editProduct(p) {
    const isNew = !p; p = p || { id: 0, name: '', sku: '', barcode: '', uktzed: '', buy: 0, sell: 0, qty: 0, track: false, serials: [], warr: '' };
    const f = FB(), sn = h('textarea', { rows: 3, placeholder: 'Додати IMEI / SN — по одному на рядок' });
    modal(isNew ? 'Новий товар' : 'Товар', h('div', {}, h('div', { class: 'fg' }, f.add('name', 'Назва *', 'text', p.name, 0, 'full'), f.add('sku', 'Артикул', 'text', p.sku), f.add('barcode', 'Штрихкод', 'text', p.barcode),
      f.add('uktzed', 'Код УКТЗЕД', 'text', p.uktzed), f.add('warr', 'Гарантія, міс. (порожньо — за замовчуванням)', 'number', p.warr), f.add('buy', 'Закупівельна ціна', 'number', p.buy), f.add('sell', 'Роздрібна ціна', 'number', p.sell),
      f.add('qty', 'Залишок (без IMEI)', 'number', p.qty), f.add('track', 'Облік IMEI / серійного №', 'check', p.track)), sn,
      p.track ? h('p', {}, 'На складі IMEI/SN: ' + p.serials.filter(s => s.st === 'in').map(s => s.sn).join(', ')) : null),
      [{ t: 'Видалити', d: 1, fn: async () => { if (isNew || !await confirmP('Видалити товар?')) return false; S.products = S.products.filter(x => x !== p); save(); draw(); } },
        { t: 'Скасувати' }, { t: 'Зберегти', p: 1, fn: () => {
          if (!f.v('name')) throw new Error('Вкажіть назву');
          Object.assign(p, { name: f.v('name'), sku: f.v('sku'), barcode: f.v('barcode'), uktzed: f.v('uktzed'), warr: f.g.warr.value === '' ? '' : f.v('warr'), buy: f.v('buy'), sell: f.v('sell'), track: f.v('track') });
          if (!p.track) p.qty = f.v('qty');
          if (isNew) { p.id = nid('prod'); S.products.push(p); }
          const list = sn.value.split('\n').map(x => x.trim()).filter(Boolean); if (list.length) { if (!p.track) throw new Error('Увімкніть облік IMEI / SN'); addSerials(p, list); }
          syncQty(p); save(); draw();
        } }], { wide: 1 });
  }
  root.append(h('div', { class: 'bar' }, h('button', { class: 'pri', onclick: () => editProduct() }, 'Новий товар'), h('span', { class: 'note' }, 'Натисніть рядок, щоб редагувати або додати IMEI/SN (прихід).')), box); draw();
}
function vParts(root) {
  const box = h('div', {}), draw = () => box.replaceChildren(table(['Назва', 'Артикул', 'Сумісні моделі', 'Залишок', 'Закупівля', 'Ціна'], S.parts.map(p => ({ bg: p.qty <= (p.min || 0) ? '#FFE0B2' : null, fn: () => edit(p), c: [p.name, p.sku, p.compat, p.qty, p.buy, p.sell] }))));
  function edit(p) {
    const isNew = !p; p = p || { id: 0, name: '', sku: '', compat: '', buy: 0, sell: 0, qty: 0, min: 0 }; const f = FB();
    modal(isNew ? 'Нова запчастина' : 'Запчастина', h('div', { class: 'fg' }, f.add('name', 'Назва *', 'text', p.name, 0, 'full'), f.add('sku', 'Артикул', 'text', p.sku), f.add('compat', 'Сумісні моделі', 'text', p.compat),
      f.add('buy', 'Закупівельна ціна', 'number', p.buy), f.add('sell', 'Ціна для клієнта', 'number', p.sell), f.add('qty', 'Залишок', 'number', p.qty), f.add('min', 'Мінімальний залишок', 'number', p.min)),
      [{ t: 'Видалити', d: 1, fn: async () => { if (isNew || !await confirmP('Видалити запчастину?')) return false; S.parts = S.parts.filter(x => x !== p); save(); draw(); } }, { t: 'Скасувати' },
        { t: 'Зберегти', p: 1, fn: () => { if (!f.v('name')) throw new Error('Вкажіть назву'); Object.assign(p, { name: f.v('name'), sku: f.v('sku'), compat: f.v('compat'), buy: f.v('buy'), sell: f.v('sell'), qty: Math.round(f.v('qty')), min: Math.round(f.v('min')) }); if (isNew) { p.id = nid('part'); S.parts.push(p); } save(); draw(); } }]);
  }
  root.append(h('div', { class: 'bar' }, h('button', { class: 'pri', onclick: () => edit() }, 'Нова запчастина'), h('span', { class: 'note' }, 'Помаранчевим підсвічено позиції на мінімальному залишку.')), box); draw();
}

/* ================= Ремонти ================= */
function vRepair(root) {
  const kan = h('div', { class: 'kan' });
  function draw() {
    kan.replaceChildren(...ST.map(s => {
      const list = S.repairs.filter(r => r.status === s);
      return h('div', {}, h('div', { class: 'kh', style: 'background:' + STC[s] }, s + ' (' + list.length + ')'),
        list.map(r => h('div', { class: 'card', onclick: () => edit(r) }, h('b', {}, r.no + ' ' + (r.model || '')), h('div', {}, clientName(r.clientId)), h('small', {}, (r.problem || '').slice(0, 50)),
          h('div', { class: 'ar' }, h('button', { onclick: e => { e.stopPropagation(); mv(r, -1); } }, '◀'), h('b', {}, fm(repTotal(r)) + ' ₴'), h('button', { onclick: e => { e.stopPropagation(); mv(r, 1); } }, '▶')))));
    }));
  }
  function mv(r, d) { const i = ST.indexOf(r.status) + d; if (i < 0 || i >= ST.length) return; if (ST[i] === 'Виданий') return edit(r, 'Виданий'); r.status = ST[i]; r.closed = null; save(); draw(); }
  function edit(r, status) {
    const isNew = !r; r = r || { id: 0, clientId: 0, type: 'Смартфон', model: '', imei: '', look: '', problem: '', pass: '', est: 0, status: 'Новий', diag: '', work: 0, warr: 30, paid: 0, method: 'Готівка', parts: [] };
    let draft = r.parts.map(p => ({ ...p })); const f = FB(), sum = h('div', { class: 'note' }), pt = h('div', {}), fis = null;
    const cs = f.add('client', 'Клієнт *', 'select', String(r.clientId || ''), clientOpts(0));
    const totals = () => { const w = f.v('work'), pp = draft.reduce((a, p) => a + p.qty * p.price, 0), cost = draft.reduce((a, p) => a + p.qty * p.cost, 0); sum.textContent = `Роботи ${fm(w)} · Запчастини ${fm(pp)} · Разом ${fm(w + pp)} · Собівартість ${fm(cost)} · Маржа ${fm(w + pp - cost)} · Борг ${fm(Math.max(0, w + pp - f.v('paid')))} ₴`; };
    const dpt = () => { pt.replaceChildren(table(['Запчастина', 'К-сть', 'Ціна', ''], draft.map((p, i) => ({ c: [p.name, String(p.qty), p.price, h('button', { class: 'dng', onclick: () => { draft.splice(i, 1); dpt(); } }, '×')] })))); totals(); };
    const addPart = async () => {
      const av = S.parts.filter(p => p.qty > 0); if (!av.length) return toast('Немає запчастин на складі');
      const n = await pickP('Запчастина', av.map(p => p.name + ' · зал. ' + p.qty + ' · ' + fm(p.sell) + ' ₴')); if (!n) return;
      const p = av.find(x => n.startsWith(x.name + ' ·')); const q = parseInt(await ask1('Кількість', 'Кількість', 1, 'number')) || 0; if (q < 1) return;
      const used = draft.filter(d => d.pid === p.id).reduce((a, d) => a + d.qty, 0) + 0, had = r.parts.filter(o => o.pid === p.id).reduce((a, o) => a + o.qty, 0);
      if (p.qty + had < used + q) return toast('Недостатньо на складі');
      draft.push({ pid: p.id, name: p.name, qty: q, cost: p.buy, price: p.sell }); dpt();
    };
    function collect() {
      const cidv = +f.v('client'); if (!cidv) throw new Error('Оберіть або створіть клієнта'); if (!f.v('model') || !f.v('problem')) throw new Error('Заповніть модель і несправність');
      Object.assign(r, { clientId: cidv, type: f.v('type'), model: f.v('model'), imei: f.v('imei'), look: f.v('look'), problem: f.v('problem'), pass: f.v('pass'), est: f.v('est'), status: f.v('status'), diag: f.v('diag'), work: f.v('work'), warr: Math.round(f.v('warr')), paid: f.v('paid'), method: f.v('method') });
      const tot = r.work + draft.reduce((a, p) => a + p.qty * p.price, 0);
      if (r.status === 'Виданий' && r.paid < tot - 0.005) r.paid = tot;
      saveRepair(r, draft);
    }
    const newCl = () => cNew(c => { const o = h('option', { value: c.id }, c.name); f.g.client.append(o); f.g.client.value = c.id; });
    modal(isNew ? 'Прийом у ремонт' : 'Замовлення ' + r.no, h('div', {},
      h('div', { class: 'fg' }, h('div', { class: 'full' }, cs, h('button', { onclick: newCl }, '+ Новий клієнт')), f.add('type', 'Тип пристрою', 'select', r.type, ['Смартфон', 'Ноутбук', 'ПК', 'Планшет', 'Навушники', 'Інше']), f.add('model', 'Модель *', 'text', r.model),
        f.add('imei', 'IMEI / SN', 'text', r.imei), f.add('pass', 'Пароль / графічний ключ', 'text', r.pass), f.add('look', 'Зовнішній вигляд / дефекти', 'area', r.look, 2, 'full'), f.add('problem', 'Заявлена несправність *', 'area', r.problem, 2, 'full'),
        f.add('est', 'Орієнтовна ціна', 'number', r.est), f.add('status', 'Статус', 'select', status || r.status, ST), f.add('diag', 'Діагноз / виконані роботи', 'area', r.diag, 2, 'full'),
        f.add('work', 'Вартість робіт', 'number', r.work), f.add('warr', 'Гарантія, днів', 'number', r.warr), f.add('paid', 'Сплачено клієнтом', 'number', r.paid), f.add('method', 'Спосіб оплати', 'select', r.method, ['Готівка', 'Картка'])),
      h('div', { class: 'bar' }, h('b', {}, 'Запчастини'), h('button', { onclick: addPart }, '+ Додати зі складу')), pt, sum),
      [{ t: 'Видалити', d: 1, fn: async () => { if (isNew || !await confirmP('Видалити замовлення? Запчастини повернуться на склад.')) return false; r.parts.forEach(o => { const x = S.parts.find(q => q.id === o.pid); if (x) x.qty += o.qty; }); S.repairs = S.repairs.filter(x => x !== r); save(); draw(); } },
        { t: 'Скасувати' }, { t: 'Зберегти', fn: () => { collect(); draw(); } },
        { t: 'Зберегти і друк 2 чеків', p: 1, fn: () => { collect(); draw(); fiscalIfIssued(r); } }], { wide: 1 });
    ['work', 'paid'].forEach(k => f.g[k].addEventListener('input', totals)); dpt();
  }
  function fiscalIfIssued(r) { if (r.status === 'Виданий' || r.paid > 0) fiscalDialog(fis => previewPrint(repairDocs(r, fis))); else previewPrint(repairDocs(r, null)); }
  root.append(h('div', { class: 'bar' }, h('button', { class: 'pri', onclick: () => edit() }, 'Прийняти в ремонт'), h('span', { class: 'note' }, 'Тапніть картку, щоб відкрити. ◀ ▶ — змінити статус.')), kan); draw();
}
function cNew(cb) {
  const f = FB(); modal('Новий клієнт', h('div', {}, f.add('name', 'Ім\'я / Назва *', 'text', ''), f.add('phone', 'Телефон', 'text', '')),
    [{ t: 'Скасувати' }, { t: 'Створити', p: 1, fn: () => { if (!f.v('name')) throw new Error('Вкажіть ім\'я'); const c = { id: nid('cl'), name: f.v('name'), phone: f.v('phone'), email: '', discount: 0, note: '' }; S.clients.push(c); save(); cb && cb(c); } }]);
}

/* ================= IT-проєкти ================= */
function vIT(root) {
  const box = h('div', {}), today = todayStr();
  const draw = () => box.replaceChildren(table(['Проєкт', 'Замовник', 'Тип', 'Статус', 'Дедлайн', 'Кошторис', 'Сплачено', 'Борг', 'Етапи'], S.projects.slice().reverse().map(p => {
    const paid = (p.pays || []).reduce((a, x) => a + x.amount, 0);
    return { bg: p.deadline < today && !['Завершено', 'Скасовано'].includes(p.status) ? '#FBE0E0' : p.status === 'Завершено' ? '#DDF3DD' : null, fn: () => edit(p), c: [p.title, clientName(p.clientId), p.kind, p.status, fdt(p.deadline), p.est, paid, Math.max(0, p.est - paid), p.stages.filter(s => s.done).length + '/' + p.stages.length] };
  })));
  function edit(p) {
    const isNew = !p; p = p || { id: 0, clientId: 0, title: '', kind: 'Сайт', desc: '', deadline: addMonths(todayStr(), 1), est: 0, status: 'Нова', stages: STAGES.map(n => ({ name: n, done: false })), pays: [] };
    const f = FB(), stages = p.stages.map(s => ({ ...s })), newPays = [], sg = h('div', {}), pl = h('div', {}), sum = h('div', { class: 'note' });
    const dr = () => {
      sg.replaceChildren(...stages.map((s, i) => h('div', { class: 'bar' }, h('input', { type: 'checkbox', checked: s.done, onchange: e => s.done = e.target.checked }), h('span', { class: 'sp' }, s.name), h('button', { class: 'dng', onclick: () => { stages.splice(i, 1); dr(); } }, '×'))));
      const all = [...(p.pays || []), ...newPays]; pl.replaceChildren(table(['Дата', 'Сума', 'Спосіб', 'Примітка'], all.map(x => ({ c: [fdt(x.dt.slice(0, 10)), x.amount, x.method, x.note || ''] }))));
      const paid = all.reduce((a, x) => a + x.amount, 0); sum.textContent = `Кошторис ${fm(f.v('est'))} · Сплачено ${fm(paid)} · Залишок ${fm(Math.max(0, f.v('est') - paid))} ₴`;
    };
    const addPay = async () => { const a = parseFloat(await ask1('Оплата', 'Сума, ₴', '', 'number')); if (!(a > 0)) return; const m = await pickP('Спосіб оплати', ['Готівка', 'Картка']); if (!m) return; const note = (await ask1('Примітка', 'Напр.: передоплата 50%', '')) || ''; newPays.push({ dt: nowStr(), amount: a, method: m, note }); dr(); };
    const addSt = async () => { const n = await ask1('Етап', 'Назва етапу', ''); if (n) { stages.push({ name: n, done: false }); dr(); } };
    const collect = () => { const cidv = +f.v('client'); if (!cidv) throw new Error('Оберіть або створіть замовника'); if (!f.v('title')) throw new Error('Вкажіть назву проєкту'); Object.assign(p, { clientId: cidv, title: f.v('title'), kind: f.v('kind'), desc: f.v('desc'), deadline: f.v('deadline'), est: f.v('est'), status: f.v('status') }); saveProject(p, stages, newPays); draw(); };
    modal(isNew ? 'Новий проєкт' : 'Проєкт', h('div', {}, h('div', { class: 'fg' }, h('div', { class: 'full' }, f.add('client', 'Замовник *', 'select', String(p.clientId || ''), clientOpts(0)), h('button', { onclick: () => cNew(c => { f.g.client.append(h('option', { value: c.id }, c.name)); f.g.client.value = c.id; }) }, '+ Новий клієнт')),
      f.add('title', 'Назва проєкту *', 'text', p.title), f.add('kind', 'Тип', 'select', p.kind, PKIND), f.add('status', 'Статус', 'select', p.status, PST), f.add('deadline', 'Дедлайн', 'date', p.deadline), f.add('est', 'Кошторис, ₴', 'number', p.est), f.add('desc', 'ТЗ / опис', 'area', p.desc, 3, 'full')),
      h('div', { class: 'bar' }, h('b', {}, 'Етапи'), h('button', { onclick: addSt }, '+ Етап')), sg, h('div', { class: 'bar' }, h('b', {}, 'Оплати'), h('button', { onclick: addPay }, '+ Оплата')), pl, sum),
      [{ t: 'Скасувати' }, { t: 'Зберегти', fn: collect }, { t: 'Зберегти і друк 2 чеків', p: 1, fn: () => { const np = newPays.slice(); collect(); fiscalDialog(fis => previewPrint(projectDocs(p, np, fis))); } }], { wide: 1 });
    f.g.est.addEventListener('input', dr); dr();
  }
  root.append(h('div', { class: 'bar' }, h('button', { class: 'pri', onclick: () => edit() }, 'Новий проєкт')), box); draw();
}

/* ================= Клієнти / Каса / Налаштування ================= */
function vClients(root) {
  const box = h('div', {}), draw = () => box.replaceChildren(table(['Ім\'я', 'Телефон', 'Знижка %', 'Покупки, ₴', 'Ремонтів', 'Проєктів'], S.clients.map(c => ({ fn: () => edit(c), c: [c.name, c.phone, c.discount || 0, S.sales.filter(s => s.clientId === c.id).reduce((a, s) => a + s.total, 0), String(S.repairs.filter(r => r.clientId === c.id).length), String(S.projects.filter(p => p.clientId === c.id).length)] }))));
  function edit(c) {
    const f = FB(); modal('Клієнт', h('div', {}, f.add('name', 'Ім\'я / Назва *', 'text', c.name), f.add('phone', 'Телефон', 'text', c.phone), f.add('discount', 'Знижка, %', 'number', c.discount || 0), f.add('note', 'Примітка', 'area', c.note, 2)),
      [{ t: 'Видалити', d: 1, fn: async () => { if (S.sales.some(s => s.clientId === c.id) || S.repairs.some(r => r.clientId === c.id) || S.projects.some(p => p.clientId === c.id)) { toast('У клієнта є документи — видалення неможливе'); return false; } if (!await confirmP('Видалити клієнта?')) return false; S.clients = S.clients.filter(x => x !== c); save(); draw(); } },
        { t: 'Скасувати' }, { t: 'Зберегти', p: 1, fn: () => { if (!f.v('name')) throw new Error('Вкажіть ім\'я'); Object.assign(c, { name: f.v('name'), phone: f.v('phone'), discount: f.v('discount'), note: f.v('note') }); save(); draw(); } }]);
  }
  root.append(h('div', { class: 'bar' }, h('button', { class: 'pri', onclick: () => cNew(draw) }, 'Новий клієнт')), box); draw();
}
function vCash(root) {
  const t = todayStr(), d = calc(t, t), m = calc(t.slice(0, 8) + '01', t), box = h('div', {});
  const k = (l, v) => h('div', {}, l, h('b', {}, fm(v) + ' ₴'));
  const bal = mt => S.cash.filter(c => c.method === mt).reduce((a, c) => a + (c.kind === 'in' ? c.amount : -c.amount), 0);
  const draw = () => box.replaceChildren(table(['Дата', 'Тип', 'Спосіб', 'Сума', 'Категорія', 'Опис'], S.cash.slice().reverse().slice(0, 300).map(c => ({ bg: c.kind === 'in' ? '#DDF3DD' : '#FBE0E0', c: [fdt(c.dt), c.kind === 'in' ? 'Надходження' : 'Витрата', c.method, c.amount, c.cat, c.desc] }))));
  async function op(kind) {
    const a = parseFloat(await ask1(kind === 'in' ? 'Надходження' : 'Витрата', 'Сума, ₴', '', 'number')); if (!(a > 0)) return;
    const cat = await pickP('Категорія', kind === 'in' ? ['Внесення в касу', 'Інше'] : ['Оренда', 'Закупівля', 'Зарплата', 'Комунальні послуги', 'Реклама', 'Податки', 'Інше']); if (!cat) return;
    const m2 = await pickP('Спосіб', ['Готівка', 'Картка']); if (!m2) return; cashAdd(kind, m2, a, cat, ''); save(); show('cash');
  }
  root.append(h('div', { class: 'kpi' }, k('Прибуток сьогодні', d.profit), k('Прибуток за місяць', m.profit), k('Готівка в касі', bal('Готівка')), k('Безготівка', bal('Картка'))),
    h('div', { class: 'note' }, 'Чистий прибуток = надходження − собівартість − витрати. «Закупівля» у витрати не входить (замість неї собівартість).'),
    h('div', { class: 'bar' }, h('button', { class: 'pri', onclick: () => op('in') }, 'Надходження'), h('button', { onclick: () => op('out') }, 'Витрата')), box); draw();
}
function vSettings(root) {
  const s = S.settings, f = FB(), tl = h('b', {}, s.targetLabel || 'не вибрано (буде вікно вибору Android)');
  const pickApp = async () => {
    const sp = SP(); if (!sp) return toast('Вибір програми працює лише в APK на планшеті');
    const r = await sp.listTargets(), t = r.targets || []; if (!t.length) return toast('Не знайдено програм, що приймають зображення');
    const n = await pickP('Програма друку (термопринтер)', ['— Завжди питати (вікно вибору) —', ...t.map(x => x.label + ' · ' + x.pkg)]); if (!n) return;
    if (n.startsWith('—')) { s.target = ''; s.targetLabel = ''; } else { const x = t.find(y => n === y.label + ' · ' + y.pkg); s.target = x.pkg; s.targetLabel = x.label; }
    save(); tl.textContent = s.targetLabel || 'не вибрано (буде вікно вибору Android)';
  };
  const mods = {}; [['retail', 'Роздріб і аксесуари'], ['parts', 'Склад запчастин'], ['repair', 'Сервісний центр / Ремонт'], ['it', 'IT-послуги та розробка']].forEach(([k, l]) => mods[k] = h('label', { class: 'f' }, h('input', { type: 'checkbox', checked: s.mods[k], onchange: e => s.mods[k] = e.target.checked }), ' ' + l));
  const testPrint = () => previewPrint(saleDocs({ id: 0, dt: nowStr(), clientId: 0, items: [{ name: 'Тестовий товар', sn: '490154203237518', qty: 1, price: 100, uktzed: '', warr: 12 }], sub: 100, disc: 0, total: 100, method: 'Картка', fiscal: null }));
  const backup = async () => { const b = btoa(unescape(encodeURIComponent(JSON.stringify(S)))), sp = SP(); if (sp) await sp.shareFiles({ files: [{ b64: b, name: 'siotorg_backup_' + todayStr() + '.json', mime: 'application/json' }], pkg: '' }); else { const a = h('a', { href: 'data:application/json;base64,' + b, download: 'siotorg_backup.json' }); document.body.append(a); a.click(); a.remove(); } };
  const restore = h('input', { type: 'file', accept: '.json,application/json', onchange: async e => { try { const j = JSON.parse(await e.target.files[0].text()); if (!j.settings) throw new Error('Невірний файл'); localStorage.setItem(KEY, JSON.stringify(j)); load(); toast('Дані відновлено'); nav(); show('settings'); } catch (er) { toast(er.message); } } });
  root.append(h('div', { class: 'fg' }, f.add('fop', 'Назва СГ (ФОП / ТОВ) — у шапці чека', 'text', s.fop), f.add('shop', 'Назва ГО (магазин) — у шапці чека', 'text', s.shop), f.add('addr', 'Адреса ГО', 'text', s.addr), f.add('ipn', 'ІПН / ЄДРПОУ', 'text', s.ipn), f.add('phone', 'Телефон', 'text', s.phone),
    f.add('vat', 'Ставка ПДВ, % (0 — без ПДВ)', 'number', s.vat), f.add('taxLetter', 'Літера податкової групи (напр. Б)', 'text', s.taxLetter), f.add('fiscalName', 'Назва ПРРО на фіскальному чеку', 'text', s.fiscalName),
    f.add('warrantyMonths', 'Гарантія за замовчуванням, міс.', 'number', s.warrantyMonths), f.add('width', 'Ширина чека', 'select', String(s.width), [['384', '58 мм (384 точки)'], ['576', '80 мм (576 точок)']]),
    f.add('mode', 'Друк двох чеків', 'select', s.mode, [['seq', 'По черзі (з підтвердженням)'], ['both', 'Обидва одним відправленням']]), f.add('printPwd', 'Друкувати пароль пристрою на акті ремонту', 'check', s.printPwd)),
    h('div', { class: 'note' }, 'Програма друку (синій котик-термопринтер тощо): ', tl), h('div', { class: 'bar' }, h('button', { onclick: pickApp }, 'Обрати програму друку'), h('button', { onclick: testPrint }, 'Тестовий друк')),
    h('b', {}, 'Модулі'), h('div', {}, Object.values(mods)),
    h('div', { class: 'bar' }, h('button', { class: 'pri', onclick: () => { Object.assign(s, { fop: f.v('fop'), shop: f.v('shop'), addr: f.v('addr'), ipn: f.v('ipn'), phone: f.v('phone'), vat: f.v('vat'), taxLetter: f.v('taxLetter'), fiscalName: f.v('fiscalName'), warrantyMonths: f.v('warrantyMonths'), width: +f.v('width'), mode: f.v('mode'), printPwd: f.v('printPwd') }); save(); nav(); toast('Збережено'); } }, 'Зберегти налаштування'),
      h('button', { onclick: backup }, 'Резервна копія (JSON)'), h('label', {}, 'Відновити: ', restore)));
}

/* ================= Навігація ================= */
const VIEWS = [['Ядро', null, [['clients', 'Клієнти', vClients], ['cash', 'Каса та прибуток', vCash]]], ['Роздріб', 'retail', [['pos', 'РМК — продаж', vPos], ['products', 'Товари та IMEI', vProducts]]],
  ['Запчастини', 'parts', [['parts', 'Склад запчастин', vParts]]], ['Сервіс', 'repair', [['repair', 'Ремонти', vRepair]]], ['Розробка', 'it', [['it', 'IT-проєкти', vIT]]], ['Сервіс', null, [['settings', 'Налаштування', vSettings]]]];
let cur = 'clients';
function show(key) {
  cur = key; const main = document.getElementById('main'); main.replaceChildren();
  for (const g of VIEWS) for (const [k, t, fn] of g[2]) if (k === key) { document.getElementById('ttl').textContent = t; fn(main); }
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.k === key));
}
function nav() {
  const n = document.getElementById('nav'); n.replaceChildren();
  VIEWS.forEach(g => { if (g[1] && !S.settings.mods[g[1]]) return; n.append(h('div', { class: 'g' }, g[0])); g[2].forEach(([k, t]) => n.append(h('a', { 'data-k': k, onclick: () => show(k) }, t))); });
  const ok = VIEWS.flatMap(g => (g[1] && !S.settings.mods[g[1]]) ? [] : g[2].map(x => x[0])); if (!ok.includes(cur)) cur = 'clients'; show(cur);
}
document.addEventListener('DOMContentLoaded', () => nav());
