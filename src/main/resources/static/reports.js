const colors = { Food: '#6d4aff', Travel: '#0ea5e9', Rent: '#f59e0b', Shopping: '#ec4899', Bills: '#14b8a6', Other: '#94a3b8' };
const baseRender = render;
render = function () { baseRender(); reports(); };

function reports() {
  const totals = {};
  data.expenses.forEach(e => { const c = e.category || 'Other'; totals[c] = (totals[c] || 0) + e.paise; });
  const sum = Object.values(totals).reduce((a, b) => a + b, 0);
  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  let at = 0;
  const slices = sorted.map(([c, v]) => `${colors[c] || colors.Other} ${at / sum * 100}% ${(at += v) / sum * 100}%`);
  $('pie').style.background = sum ? `conic-gradient(${slices})` : 'var(--line)';
  fill('legend', sorted.map(([c, v], i) => {
    const li = item(c + (i === 0 ? ' (highest)' : ''), `${rs(v)}, ${Math.round(v / sum * 100)}%`);
    const dot = el('i'); dot.style.background = colors[c] || colors.Other;
    li.firstChild.prepend(dot); return li;
  }), 'No data yet.');

  const month = new Date().toLocaleDateString('en-CA').slice(0, 7);
  const spent = data.expenses.filter(e => e.date?.startsWith(month)).reduce((s, e) => s + e.paise, 0);
  const budget = Math.round(Number(localStorage.getItem('budget')) * 100);
  $('budget').value = budget ? budget / 100 : '';
  $('budgetInfo').textContent = !budget ? 'Set a budget to track this month.'
    : spent > budget ? `Over budget by ${rs(spent - budget)}` : `${rs(spent)} spent, ${rs(budget - spent)} left`;
  $('budgetInfo').className = budget && spent > budget ? 'red' : 'green';
}

$('budget').onchange = () => { localStorage.setItem('budget', Math.max(Number($('budget').value), 0)); reports(); };
$('pdf').onclick = () => print();
$('csv').onclick = () => {
  // formula injection se bachav
  const cell = v => { let t = String(v ?? ''); if (/^[=+\-@]/.test(t)) t = "'" + t; return `"${t.replaceAll('"', '""')}"`; };
  const rows = [['Date', 'Name', 'Category', 'Amount', 'Paid by', 'Description'],
    ...data.expenses.map(e => [e.date, e.title, e.category || 'Other', e.paise / 100, name(e.payerId), e.description])];
  const a = el('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
  a.download = 'splitmate-report.csv'; a.click(); URL.revokeObjectURL(a.href);
};
