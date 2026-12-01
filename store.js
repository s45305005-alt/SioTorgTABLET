'use strict';
/* Сховище (localStorage) і бізнес-логіка */
const KEY = 'siotorg_tablet_v1';
const DEF = {
  seq: {},
  settings: {
    fop: 'ФОП Прізвище І.П.', shop: 'Магазин "SioТорг"', addr: '', ipn: '', phone: '', vat: 0, taxLetter: '', fiscalName: 'Checkbox',
    width: 384, target: '', targetLabel: '', mode: 'seq', printPwd: false, warrantyMonths: 12,
    mods: { retail: true, parts: true, repair: true, it: true }
  },
  clients: [], products: [], parts: [], sales: [], repairs: [], projects: [], cash: []
};
let S;
function load() {
  let l = null; try { l = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  S = Object.assign(JSON.parse(JSON.stringify(DEF)), l || {});
  S.settings = Object.assign(JSON.parse(JSON.stringify(DEF.settings)), S.settings);
  S.settings.mods = Object.assign({ retail: true, parts: true, repair: true, it: true }, S.settings.mods);
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { alert('Не вдалося зберегти дані: ' + e.message); } }
function nid(k) { S.seq[k] = (S.seq[k] || 0) + 1; return S.seq[k]; }
load();

const fm = n => (Math.round((+n || 0) * 100) / 100).toFixed(2);
const p2 = n => String(n).padStart(2, '0');
const nowStr = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const fdt = s => s ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` + (s.length > 10 ? ' ' + s.slice(11, 16) : '') : '';
const todayStr = () => nowStr().slice(0, 10);
const num = (p, id) => p + String(id).padStart(6, '0');
function addMonths(dt, m) { const d = new Date(dt.slice(0, 10) + 'T12:00:00'); d.setMonth(d.getMonth() + m); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; }

const ST = ['Новий', 'Діагностика', 'Чекає запчастину', 'В роботі', 'Готовий', 'Виданий'];
const STC = { 'Новий': '#DCE9FF', 'Діагностика': '#E6DAFF', 'Чекає запчастину': '#FFE0B2', 'В роботі': '#FFF3B0', 'Готовий': '#CDEFD0', 'Виданий': '#E0E0E0' };
const PST = ['Нова', 'В роботі', 'На тестуванні', 'Завершено', 'Скасовано'];
const PKIND = ['Сайт', 'Десктоп / мобільний софт', 'Бот', 'Інше'];
const STAGES = ['Дизайн', 'Верстка', 'Бекенд', 'Тестування', 'Деплой'];

const inStock = p => p.track ? p.serials.filter(s => s.st === 'in').length : p.qty;
const syncQty = p => { if (p.track) p.qty = inStock(p); };
const client = id => S.clients.find(c => c.id === id);
const clientName = id => (client(id) || {}).name || 'Роздрібний покупець';

function luhn(s) { let t = 0; [...s].reverse().forEach((c, i) => { let d = +c; if (i % 2) { d *= 2; if (d > 9) d -= 9; } t += d; }); return t % 10 === 0; }
function checkSn(s) {
  s = s.trim(); if (!s) throw new Error('Порожній IMEI / SN');
  if (/^\d{15}$/.test(s) && !luhn(s)) throw new Error('IMEI ' + s + ' не проходить перевірку контрольної суми');
  return s;
}
function cashAdd(kind, method, amount, cat, desc, ref) {
  if (amount > 0) S.cash.push({ id: nid('cash'), dt: nowStr(), kind, method, amount: +fm(amount), cat, desc: desc || '', ref: ref || '' });
}
function addSerials(p, list) {
  const seen = new Set();
  for (let s of list) {
    s = checkSn(s); if (seen.has(s)) throw new Error('Дубль номера ' + s); seen.add(s);
    for (const q of S.products) { const ex = q.serials.find(x => x.sn === s); if (ex && ex.st === 'in') throw new Error('Номер ' + s + ' вже на складі'); }
  }
  seen.forEach(s => {
    S.products.forEach(q => { q.serials = q.serials.filter(x => !(x.sn === s && x.st !== 'in')); syncQty(q); });
    p.serials.push({ sn: s, st: 'in' });
  });
  syncQty(p);
}
function makeSale(cart, clientId, disc, method, fiscal) {
  if (!cart.length) throw new Error('Кошик порожній');
  for (const i of cart) {
    const p = S.products.find(x => x.id === i.pid);
    if (p.track) { const s = p.serials.find(x => x.sn === i.sn); if (!s || s.st !== 'in') throw new Error('IMEI/SN ' + i.sn + ' відсутній на складі'); }
    else if (p.qty < i.qty) throw new Error('Недостатньо товару «' + p.name + '»');
  }
  const sub = cart.reduce((a, i) => a + i.qty * i.price, 0), total = +fm(sub * (1 - disc / 100));
  const sale = { id: nid('sale'), dt: nowStr(), clientId, items: cart.map(i => ({ ...i })), sub, disc, total, method, fiscal: fiscal && fiscal.no ? fiscal : null };
  cart.forEach(i => {
    const p = S.products.find(x => x.id === i.pid);
    if (p.track) { p.serials.find(x => x.sn === i.sn).st = 'sold'; syncQty(p); } else p.qty -= i.qty;
  });
  S.sales.push(sale);
  cashAdd('in', method, total, 'Продаж', 'Продаж №' + sale.id, 'sale:' + sale.id);
  const c = client(clientId);
  if (c) { const spent = S.sales.filter(s => s.clientId === c.id).reduce((a, s) => a + s.total, 0); c.discount = Math.max(c.discount || 0, Math.min(10, Math.floor(spent / 5000))); }
  save(); return sale;
}
function returnSn(sn) {
  for (let k = S.sales.length - 1; k >= 0; k--) {
    const s = S.sales[k], it = s.items.find(i => i.sn === sn && !i.ret);
    if (it) {
      it.ret = true; const p = S.products.find(x => x.id === it.pid); const e = p && p.serials.find(x => x.sn === sn);
      if (e) { e.st = 'in'; syncQty(p); }
      const refund = +fm(it.price * (1 - s.disc / 100)); cashAdd('out', s.method, refund, 'Повернення', 'Повернення SN ' + sn + ' (чек №' + s.id + ')', 'ret:' + s.id);
      save(); return refund;
    }
  }
  throw new Error('Продаж цього IMEI/SN не знайдено або повернення вже оформлено');
}
const repTotal = r => (+r.work || 0) + r.parts.reduce((a, p) => a + p.qty * p.price, 0);

function saveRepair(rep, draft) {
  const old = rep.parts || [], need = {};
  draft.forEach(p => need[p.pid] = (need[p.pid] || 0) + p.qty);
  for (const pid in need) {
    const x = S.parts.find(q => q.id === +pid), had = old.filter(o => o.pid == pid).reduce((a, o) => a + o.qty, 0);
    if (!x || x.qty + had < need[pid]) throw new Error('Недостатньо запчастини «' + (x ? x.name : pid) + '»');
  }
  old.forEach(o => { const x = S.parts.find(q => q.id === o.pid); if (x) x.qty += o.qty; });
  draft.forEach(p => { S.parts.find(q => q.id === p.pid).qty -= p.qty; });
  rep.parts = draft.map(p => ({ ...p }));
  if (rep.status === 'Виданий') rep.closed = rep.closed || nowStr(); else rep.closed = null;
  const prev = rep._paid || 0, delta = +fm(rep.paid - prev);
  if (!rep.id) { rep.id = nid('rep'); rep.no = num('Р-', rep.id); rep.created = nowStr(); S.repairs.push(rep); }
  if (delta > 0) cashAdd('in', rep.method || 'Готівка', delta, 'Ремонт', 'Оплата ремонту ' + rep.no, 'rep:' + rep.id);
  else if (delta < 0) cashAdd('out', rep.method || 'Готівка', -delta, 'Повернення', 'Повернення за ремонт ' + rep.no, 'rep:' + rep.id);
  rep._paid = rep.paid; save(); return rep;
}
function saveProject(pr, stages, newPays) {
  if (!pr.id) { pr.id = nid('prj'); pr.created = nowStr(); S.projects.push(pr); }
  pr.stages = stages; pr.pays = pr.pays || [];
  newPays.forEach(p => { pr.pays.push(p); cashAdd('in', p.method, p.amount, 'IT-проєкти', 'Проєкт №' + pr.id + ': ' + pr.title, 'it:' + pr.id); });
  save(); return pr;
}
function calc(a, b) {
  const inR = d => { const x = d.slice(0, 10); return x >= a && x <= b; };
  const r = { sales: 0, repair: 0, it: 0, other: 0, cogs: 0, exp: 0 };
  S.cash.forEach(c => {
    if (!inR(c.dt)) return;
    if (c.kind === 'in') { if (c.cat === 'Продаж') r.sales += c.amount; else if (c.cat === 'Ремонт') r.repair += c.amount; else if (c.cat === 'IT-проєкти') r.it += c.amount; else r.other += c.amount; }
    else if (c.cat !== 'Закупівля') r.exp += c.amount;
  });
  S.sales.forEach(s => { if (inR(s.dt)) s.items.forEach(i => { if (!i.ret) r.cogs += i.cost * i.qty; }); });
  S.repairs.forEach(x => { if (x.closed && inR(x.closed)) x.parts.forEach(p => r.cogs += p.cost * p.qty); });
  r.profit = r.sales + r.repair + r.it + r.other - r.cogs - r.exp; return r;
}
if (typeof module !== 'undefined') module.exports = {};
