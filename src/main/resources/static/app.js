const $ = id => document.getElementById(id);
const rs = p => '₹' + (p / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
let data, editing = null;
const name = id => data.members.find(m => m.id === id)?.name ?? '?';

// textContent se user input safe rehta hai
function el(tag, text = '', cls = '') { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; }
function btn(text, fn) { const b = el('button', text); b.type = 'button'; b.onclick = fn; return b; }
function item(title, sub, ...right) {
  const li = el('li'), left = el('div', title), box = el('div', '', 'row');
  left.append(el('small', sub)); box.append(...right); li.append(left, box); return li;
}
function fill(id, items, empty) { $(id).replaceChildren(...(items.length ? items : [el('li', empty)])); }

async function api(url, method = 'GET', body) {
  const res = await fetch('/api' + url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const text = await res.text(), json = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(json?.message || 'Something went wrong. Check your input.');
  return json;
}
async function run(action) {
  try { $('error').textContent = ''; await action?.(); data = await api('/summary'); render(); return true; }
  catch (e) { $('error').textContent = e.message; return false; }
}

function render() {
  const { members, expenses, balances, payments, history } = data;
  const me = Number(localStorage.getItem('me')) || members[0]?.id;
  $('me').replaceChildren(...members.map(m => new Option(m.name, m.id)));
  $('me').value = me;
  const bal = balances[me] || 0;
  $('total').textContent = rs(expenses.reduce((s, e) => s + e.paise, 0));
  $('owe').textContent = rs(Math.max(-bal, 0));
  $('owed').textContent = rs(Math.max(bal, 0));
  $('count').textContent = members.filter(m => m.id !== me).length;

  const sorted = [...expenses].sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id - a.id);
  const line = (e, ...x) => item(`${e.title}: ${rs(e.paise)}`, `${e.date || 'No date'}, ${e.category || 'Other'}, paid by ${name(e.payerId)}${e.description ? '. ' + e.description : ''}`, ...x);
  fill('recent', sorted.slice(0, 5).map(e => line(e)), 'No expenses yet. Add your first one.');
  const q = $('search').value.toLowerCase();
  fill('list', sorted.filter(e => `${e.title} ${e.category || 'Other'}`.toLowerCase().includes(q)).map(e => line(e,
    btn('Edit', () => edit(e)),
    btn('Delete', () => confirm('Delete this expense?') && run(() => api('/expenses/' + e.id, 'DELETE'))))), 'No matching expenses.');

  const months = {};
  sorted.filter(e => e.date).forEach(e => months[e.date.slice(0, 7)] = (months[e.date.slice(0, 7)] || 0) + e.paise);
  const max = Math.max(...Object.values(months), 1);
  $('months').replaceChildren(...Object.entries(months).slice(0, 6).map(([m, v]) => {
    const d = el('div', '', 'bar'), i = el('i'); i.style.width = v / max * 55 + '%';
    d.append(el('span', m), i, el('span', rs(v))); return d;
  }));

  const fq = $('friendSearch').value.toLowerCase();
  fill('members', members.filter(m => m.name.toLowerCase().includes(fq)).map(m => {
    const b = balances[m.id] || 0;
    const li = item(m.name, b > 0 ? `Gets back ${rs(b)}` : b < 0 ? `Owes ${rs(-b)}` : 'Settled',
      btn('Edit', () => { const n = prompt('New name', m.name); if (n !== null) run(() => api('/members/' + m.id, 'PUT', { name: n })); }),
      btn('Delete', () => confirm('Delete this friend?') && run(() => api('/members/' + m.id, 'DELETE'))));
    li.querySelector('small').className = b > 0 ? 'green' : b < 0 ? 'red' : '';
    li.prepend(el('span', m.name[0].toUpperCase(), 'avatar'));
    return li;
  }), 'No friends found.');

  fill('payments', payments.map(p => item(`${name(p.from)} pays ${name(p.to)}`, rs(p.paise),
    btn('Settle up', () => confirm('Mark as paid?') && run(() => api('/settlements', 'POST', { fromId: p.from, toId: p.to, paise: p.paise }))))), 'All settled.');
  fill('history', [...history].reverse().map(h => item(`${name(h.fromId)} paid ${name(h.toId)}`, `${rs(h.paise)} on ${h.date}`,
    btn('Undo', () => run(() => api('/settlements/' + h.id, 'DELETE'))))), 'No payments yet.');
  if (editing === null) resetForm();
}

function friendsBoxes(e) {
  const type = $('type').value;
  $('payer').replaceChildren(...data.members.map(m => new Option('Paid by ' + m.name, m.id)));
  $('shared').replaceChildren(...data.members.map(m => {
    const row = el('label', '', 'share'), box = el('input'), val = el('input');
    box.type = 'checkbox'; box.value = m.id; box.checked = !e || e.sharedBy.includes(m.id);
    val.type = 'number'; val.min = 0; val.step = '0.01'; val.hidden = type === 'EQUAL';
    val.placeholder = type === 'PERCENT' ? '%' : '₹';
    if (e?.splitValues?.[m.id] !== undefined) val.value = e.splitValues[m.id] / 100;
    row.append(box, el('span', m.name), val); return row;
  }));
}
function resetForm() {
  editing = null; $('expenseForm').reset(); $('formTitle').textContent = 'Add expense';
  $('date').value = new Date().toLocaleDateString('en-CA');
  friendsBoxes();
}
function edit(e) {
  editing = e.id; $('formTitle').textContent = 'Edit expense';
  $('title').value = e.title; $('amount').value = e.paise / 100;
  $('date').value = e.date || ''; $('category').value = e.category || 'Other';
  $('description').value = e.description || ''; $('type').value = e.splitType || 'EQUAL';
  friendsBoxes(e); $('payer').value = e.payerId; scrollTo(0, 0);
}
// type badalne par selection bana rahe
$('type').onchange = () => {
  const payer = $('payer').value;
  friendsBoxes({ sharedBy: [...document.querySelectorAll('#shared input:checked')].map(c => Number(c.value)) });
  $('payer').value = payer;
};
$('cancel').onclick = resetForm;

$('expenseForm').onsubmit = async ev => {
  ev.preventDefault();
  const rows = [...document.querySelectorAll('.share')].map(r => r.querySelectorAll('input')).filter(([box]) => box.checked);
  const body = {
    title: $('title').value.trim(), paise: Math.round($('amount').value * 100), date: $('date').value,
    category: $('category').value, description: $('description').value.trim(), payerId: Number($('payer').value),
    splitType: $('type').value, sharedBy: rows.map(([b]) => Number(b.value)),
    splitValues: Object.fromEntries(rows.map(([b, v]) => [b.value, Math.round(v.value * 100)]))
  };
  const id = editing;
  if (await run(() => api(id ? '/expenses/' + id : '/expenses', id ? 'PUT' : 'POST', body))) resetForm();
};
$('memberForm').onsubmit = async ev => {
  ev.preventDefault();
  if (await run(() => api('/members', 'POST', { name: $('name').value }))) ev.target.reset();
};
$('search').oninput = $('friendSearch').oninput = () => render();
$('me').onchange = () => { localStorage.setItem('me', $('me').value); render(); };
$('theme').onclick = () => localStorage.setItem('dark', document.body.classList.toggle('dark') ? '1' : '');
document.body.classList.toggle('dark', !!localStorage.getItem('dark'));
function route() {
  const page = location.hash.slice(1) || 'dashboard';
  document.querySelectorAll('main').forEach(m => m.classList.toggle('on', m.id === page));
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + page));
}
addEventListener('hashchange', route);
route();
run();
