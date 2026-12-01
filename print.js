'use strict';
/* Чеки: побудова рядків за шаблоном, рендер у PNG (термопринтер 58 мм = 384 точки), відправка у програму друку */

const hdrLines = () => {
  const s = S.settings;
  return [s.fop && { c: s.fop, b: 1 }, s.shop && { c: s.shop }, s.addr && { c: s.addr, s: 1 }, s.ipn && { c: 'ІПН ' + s.ipn },
    s.phone && { c: 'Тел. ' + s.phone, s: 1 }, { hr: 1 }].filter(Boolean);
};

/* Платіжний чек за шаблоном: шапка (СГ/ГО/адреса/ІПН) → позиції → спосіб оплати → сума → податок → реквізити.
   Фіскальні реквізити (номер чека, ФН ПРРО, QR) друкуються ТІЛЬКИ якщо введені реальні дані з ПРРО. */
function payLines(o) {
  const s = S.settings, L = hdrLines(), fis = o.fiscal && o.fiscal.no ? o.fiscal : null, letter = s.taxLetter ? ' ' + s.taxLetter : '';
  if (!fis) L.push({ c: 'ТОВАРНИЙ ЧЕК № ' + o.no, b: 1 }, { sp: 4 });
  o.items.forEach(i => {
    if (i.uktzed) L.push({ l: 'Код УКТЗЕД:', s: 1 }, { l: i.uktzed, s: 1 });
    L.push({ l: i.name });
    if (i.sn) L.push({ l: 'IMEI/SN: ' + i.sn, s: 1 });
    L.push({ lr: [i.qty + ' x ' + fm(i.price), fm(i.qty * i.price) + letter], s: 1 });
  });
  L.push({ hr: 1 });
  if (o.disc) L.push({ lr: ['Знижка ' + o.disc + '%', '-' + fm(o.sub - o.total)] });
  if (o.method === 'Картка') L.push({ lr: ['Безготівка', fm(o.total) + ' ГРН'] }, { lr: ['', 'Картка'], s: 1 });
  else L.push({ lr: ['Готівка', fm(o.total) + ' ГРН'] });
  L.push({ sp: 4 }, { lr: ['Сума', fm(o.total) + ' ГРН'], b: 1 }, { sp: 4 });
  if (+s.vat > 0) L.push({ l: 'ПДВ' + letter, s: 1 }, { lr: ['ПДВ ' + s.vat + '%', fm(o.total * s.vat / (100 + +s.vat))], s: 1 });
  L.push({ hr: 1 });
  if (fis) {
    L.push({ l: 'Чек № ' + fis.no, s: 1 }, { l: fdt(o.dt), s: 1 });
    if (fis.fn) L.push({ l: 'ФН ПРРО ' + fis.fn, s: 1 });
    L.push({ l: 'ФІСКАЛЬНИЙ ЧЕК', s: 1 }, { c: s.fiscalName || '', b: 1 });
    if (fis.url) L.push({ qr: fis.url });
  } else {
    L.push({ c: fdt(o.dt) }, { c: 'Розрахунковий документ.', s: 1 }, { c: 'Не є фіскальним чеком.', s: 1 });
  }
  L.push({ sp: 10 }); return L;
}
const warrText = [
  'Гарантійний термін обчислюється з дня продажу.',
  'Гарантія не поширюється на механічні пошкодження, сліди рідини, самостійний ремонт, порушення правил експлуатації.',
  'Обмін / повернення товару належної якості — згідно з Законом України «Про захист прав споживачів».',
  'Для гарантійного обслуговування пред\'явіть талон і чек.'];

function warrantyLines(sale) {
  const L = [{ c: 'ГАРАНТІЙНИЙ ТАЛОН', b: 1 }, { c: '№ ' + num('Ч-', sale.id), b: 1 }, ...hdrLines(),
    { lr: ['Дата продажу', fdt(sale.dt.slice(0, 10))] }, { lr: ['Покупець', clientName(sale.clientId)], s: 1 }, { hr: 1 }];
  sale.items.forEach(i => {
    const m = i.warr != null && i.warr !== '' ? +i.warr : S.settings.warrantyMonths;
    L.push({ l: i.name, b: 1 });
    if (i.sn) L.push({ l: 'IMEI / SN: ' + i.sn, b: 1 });
    L.push({ lr: ['Кількість', String(i.qty)], s: 1 }, { lr: ['Гарантія', m + ' міс.'], s: 1 }, { lr: ['Діє до', fdt(addMonths(sale.dt, m))], s: 1 }, { sp: 4 });
  });
  L.push({ hr: 1 }, ...warrText.map(t => ({ l: t, s: 1 })), { sp: 14 }, { l: 'Продавець: ________________' }, { sp: 10 }, { l: 'Покупець:  ________________' }, { sp: 14 });
  return L;
}
function repairActLines(r) {
  const s = S.settings, L = [{ c: 'КВИТАНЦІЯ-АКТ ПРО РЕМОНТ', b: 1 }, { c: '№ ' + r.no, b: 1 }, ...hdrLines(),
    { lr: ['Прийнято', fdt(r.created)] }, { lr: ['Клієнт', clientName(r.clientId)] }];
  const c = client(r.clientId); if (c && c.phone) L.push({ lr: ['Телефон', c.phone] });
  L.push({ hr: 1 }, { lr: ['Пристрій', (r.type || '') + ' ' + (r.model || '')] }, { lr: ['IMEI / SN', r.imei || '—'], b: 1 },
    { l: 'Зовнішній вигляд / дефекти:', s: 1 }, { l: r.look || '—' }, { l: 'Заявлена несправність:', s: 1 }, { l: r.problem || '—' });
  if (s.printPwd && r.pass) L.push({ lr: ['Пароль / ключ', r.pass] }); else if (r.pass) L.push({ lr: ['Пароль / ключ', 'вказано клієнтом'], s: 1 });
  L.push({ lr: ['Орієнтовна ціна', fm(r.est) + ' ГРН'] }, { lr: ['Статус', r.status], b: 1 }, { hr: 1 });
  if (r.diag) L.push({ l: 'Діагноз / виконані роботи:', s: 1 }, { l: r.diag });
  L.push({ lr: ['Роботи', fm(r.work) + ' ГРН'] });
  r.parts.forEach(p => L.push({ l: p.name, s: 1 }, { lr: [p.qty + ' x ' + fm(p.price), fm(p.qty * p.price) + ' ГРН'], s: 1 }));
  const tot = repTotal(r);
  L.push({ hr: 1 }, { lr: ['РАЗОМ', fm(tot) + ' ГРН'], b: 1 }, { lr: ['Сплачено', fm(r.paid) + ' ГРН'] }, { lr: ['До сплати', fm(Math.max(0, tot - r.paid)) + ' ГРН'], b: 1 }, { hr: 1 },
    { lr: ['Гарантія', (r.warr || 0) + ' днів'] });
  if (r.closed) L.push({ lr: ['Видано', fdt(r.closed)] }, { lr: ['Гарантія до', fdt(new Date(new Date(r.closed.slice(0, 10) + 'T12:00:00').getTime() + (r.warr || 0) * 864e5).toISOString().slice(0, 10))] });
  L.push({ sp: 4 }, { l: 'Гарантія не поширюється на механічні пошкодження, сліди рідини, сторонній ремонт. Виконавець не відповідає за дані на пристрої. Пристрій, не забраний протягом 60 днів після повідомлення, передається на платне зберігання.', s: 1 },
    { sp: 14 }, { l: 'Прийняв: ________________' }, { sp: 10 }, { l: 'Клієнт:  ________________' }, { sp: 14 });
  return L;
}
function projectCardLines(p) {
  const paid = (p.pays || []).reduce((a, x) => a + x.amount, 0), L = [{ c: 'КАРТКА ПРОЄКТУ', b: 1 }, { c: '№ ' + num('П-', p.id), b: 1 }, ...hdrLines(),
    { lr: ['Замовник', clientName(p.clientId)] }, { lr: ['Тип', p.kind] }, { l: p.title, b: 1 }, { lr: ['Статус', p.status] }, { lr: ['Дедлайн', fdt(p.deadline)] }, { hr: 1 }];
  if (p.desc) L.push({ l: 'ТЗ / опис:', s: 1 }, { l: p.desc.length > 400 ? p.desc.slice(0, 400) + '…' : p.desc }, { hr: 1 });
  L.push({ l: 'Етапи:', s: 1 }); p.stages.forEach(s => L.push({ l: (s.done ? '[x] ' : '[ ] ') + s.name }));
  L.push({ hr: 1 }, { lr: ['Кошторис', fm(p.est) + ' ГРН'], b: 1 });
  (p.pays || []).forEach(x => L.push({ lr: [fdt(x.dt.slice(0, 10)) + (x.note ? ' ' + x.note : ''), fm(x.amount)], s: 1 }));
  L.push({ lr: ['Сплачено', fm(paid) + ' ГРН'] }, { lr: ['Залишок', fm(Math.max(0, p.est - paid)) + ' ГРН'], b: 1 }, { sp: 14 }, { l: 'Виконавець: ________________' }, { sp: 10 }, { l: 'Замовник:   ________________' }, { sp: 14 });
  return L;
}

/* --- набори документів (завжди 2 чеки: платіжний + додатковий) --- */
function saleDocs(sale) {
  return [{ title: 'Чек', lines: payLines({ no: num('Ч-', sale.id), dt: sale.dt, items: sale.items, sub: sale.sub, disc: sale.disc, total: sale.total, method: sale.method, fiscal: sale.fiscal }) },
    { title: 'Гарантійний талон (IMEI/SN)', lines: warrantyLines(sale) }];
}
function repairDocs(r, fiscal) {
  const docs = [], tot = repTotal(r);
  if (r.status === 'Виданий') docs.push({ title: 'Чек', lines: payLines({ no: r.no, dt: r.closed || nowStr(), items: [{ name: 'Робота: ремонт ' + (r.model || ''), qty: 1, price: +r.work || 0 }, ...r.parts.map(p => ({ name: p.name, qty: p.qty, price: p.price }))].filter(i => i.price > 0), sub: tot, disc: 0, total: tot, method: r.method || 'Готівка', fiscal }) });
  else if (r.paid > 0) docs.push({ title: 'Чек (передоплата)', lines: payLines({ no: r.no, dt: nowStr(), items: [{ name: 'Передоплата за ремонт ' + r.no, qty: 1, price: r.paid }], sub: r.paid, disc: 0, total: r.paid, method: r.method || 'Готівка', fiscal }) });
  docs.push({ title: 'Квитанція-акт про ремонт', lines: repairActLines(r) });
  return docs;
}
function projectDocs(p, newPays, fiscal) {
  const sum = newPays.reduce((a, x) => a + x.amount, 0), docs = [];
  if (sum > 0) docs.push({ title: 'Чек', lines: payLines({ no: num('П-', p.id), dt: nowStr(), items: newPays.map(x => ({ name: 'Розробка: ' + p.title + (x.note ? ' (' + x.note + ')' : ''), qty: 1, price: x.amount })), sub: sum, disc: 0, total: sum, method: newPays[0].method, fiscal }) });
  docs.push({ title: 'Картка проєкту', lines: projectCardLines(p) }); return docs;
}

/* --- рендер у PNG --- */
function renderReceipt(lines, W) {
  const pad = 8, cw = W - pad * 2, big = Math.round(W / 19), small = Math.round(W / 22), lh = 1.28;
  const font = (sz, b) => (b ? 'bold ' : '') + sz + 'px "Roboto Mono","DejaVu Sans Mono","Courier New",monospace';
  const mc = document.createElement('canvas'), m = mc.getContext('2d');
  const wrap = (t, f, w) => {
    m.font = f; const out = [];
    for (const para of String(t).split('\n')) {
      let cur = '';
      for (const word of para.split(' ')) {
        const tt = cur ? cur + ' ' + word : word;
        if (m.measureText(tt).width <= w) { cur = tt; continue; }
        if (cur) out.push(cur);
        let wd = word;
        while (m.measureText(wd).width > w && wd.length > 1) { let i = wd.length - 1; while (i > 1 && m.measureText(wd.slice(0, i)).width > w) i--; out.push(wd.slice(0, i)); wd = wd.slice(i); }
        cur = wd;
      }
      out.push(cur);
    }
    return out;
  };
  let y = pad; const cmds = [];
  for (const ln of lines) {
    const sz = ln.s ? small : big, f = font(sz, ln.b), step = Math.round(sz * lh);
    if (ln.sp) { y += ln.sp; continue; }
    if (ln.hr) { cmds.push({ t: 'hr', y: y + 6 }); y += 14; continue; }
    if (ln.qr) {
      const q = qrcode(0, 'M'); q.addData(ln.qr); q.make(); const n = q.getModuleCount(), size = Math.min(cw, 200), cell = Math.floor(size / n), real = cell * n;
      cmds.push({ t: 'qr', y, q, n, cell, x: Math.round((W - real) / 2) }); y += real + 8; continue;
    }
    if (ln.c != null) { wrap(ln.c, f, cw).forEach(t => { cmds.push({ t: 'tx', x: W / 2, y, s: t, f, a: 'center' }); y += step; }); continue; }
    if (ln.l != null) { wrap(ln.l, f, cw).forEach(t => { cmds.push({ t: 'tx', x: pad, y, s: t, f, a: 'left' }); y += step; }); continue; }
    if (ln.lr) {
      m.font = f; const rw = ln.lr[1] ? m.measureText(ln.lr[1]).width : 0, lw = Math.max(40, cw - rw - 10), parts = wrap(ln.lr[0], f, lw);
      if (!parts.length) parts.push('');
      parts.forEach((t, i) => { cmds.push({ t: 'tx', x: pad, y, s: t, f, a: 'left' }); if (i === 0 && ln.lr[1]) cmds.push({ t: 'tx', x: W - pad, y, s: ln.lr[1], f, a: 'right' }); y += step; });
    }
  }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = Math.ceil(y + pad);
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, W, cv.height); c.fillStyle = '#000'; c.textBaseline = 'top';
  cmds.forEach(k => {
    if (k.t === 'tx') { c.font = k.f; c.textAlign = k.a; c.fillText(k.s, k.x, k.y); }
    else if (k.t === 'hr') { for (let x = pad; x < W - pad; x += 6) c.fillRect(x, k.y, 3, 2); }
    else if (k.t === 'qr') { for (let r = 0; r < k.n; r++) for (let q = 0; q < k.n; q++) if (k.q.isDark(r, q)) c.fillRect(k.x + q * k.cell, k.y + r * k.cell, k.cell, k.cell); }
  });
  return cv.toDataURL('image/png');
}

/* --- відправка в програму друку --- */
const SP = () => (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) ? window.Capacitor.registerPlugin('ShareToApp') : null;
async function shareImages(dataUrls, names) {
  const files = dataUrls.map((u, i) => ({ b64: u.split(',')[1], name: names[i] + '.png', mime: 'image/png' })), sp = SP();
  if (sp) { await sp.shareFiles({ files, pkg: S.settings.target || '' }); return; }
  if (navigator.canShare && navigator.share) {
    const fl = files.map(f => new File([Uint8Array.from(atob(f.b64), c => c.charCodeAt(0))], f.name, { type: f.mime }));
    if (navigator.canShare({ files: fl })) { await navigator.share({ files: fl }); return; }
  }
  files.forEach(f => { const a = document.createElement('a'); a.href = 'data:image/png;base64,' + f.b64; a.download = f.name; document.body.append(a); a.click(); a.remove(); });
}
async function printDocs(docs) {
  const imgs = docs.map(d => renderReceipt(d.lines, +S.settings.width || 384)), names = docs.map((d, i) => 'cheque_' + (i + 1));
  if (S.settings.mode === 'both' || imgs.length === 1) return shareImages(imgs, names);
  for (let i = 0; i < imgs.length; i++) {
    if (i > 0 && !await confirmP('Чек ' + i + ' відправлено на друк. Коли принтер закінчить — відправити чек ' + (i + 1) + ': «' + docs[i].title + '»?', 'Друкувати чек ' + (i + 1))) return;
    await shareImages([imgs[i]], [names[i]]);
  }
}
