/* ─── STATE ─── */
let budget = 0;
let entries = JSON.parse(localStorage.getItem('bf_entries') || '[]');
let savedBudget = parseFloat(localStorage.getItem('bf_budget') || '0');
let currentFilter = 'all';
let editId = null;

if (savedBudget) budget = savedBudget;

/* ─── INIT ─── */
document.addEventListener('DOMContentLoaded', () => {
    // Date
    const now = new Date();
    document.getElementById('headerDate').textContent =
        now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    if (budget) document.getElementById('budgetInput').value = budget;
    updateUI();
});

/* ─── BUDGET ─── */
function setBudget() {
    const val = parseFloat(document.getElementById('budgetInput').value);
    if (isNaN(val) || val < 0) { showToast('⚠️ Enter a valid budget amount'); return; }
    budget = val;
    localStorage.setItem('bf_budget', budget);
    updateUI();
    showToast('✅ Budget set to PKR ' + fmt(budget));
}

/* ─── ADD ENTRY ─── */
function addExpense() {
    const title = document.getElementById('expenseTitle').value.trim();
    const cost = parseFloat(document.getElementById('expenseCost').value);
    const type = document.getElementById('expenseType').value; // e.g. "expense-food"

    if (!title) { showToast('⚠️ Please enter a title'); return; }
    if (isNaN(cost) || cost <= 0) { showToast('⚠️ Enter a valid amount'); return; }

    const [kind, cat] = type.split('-');
    const entry = {
        id: Date.now(),
        title, amount: cost, kind, cat,
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    };
    entries.unshift(entry);
    save();
    updateUI();

    document.getElementById('expenseTitle').value = '';
    document.getElementById('expenseCost').value = '';
    showToast(kind === 'income' ? '💵 Income added!' : '✅ Expense added!');
}

/* ─── DELETE ─── */
function deleteEntry(id) {
    entries = entries.filter(e => e.id !== id);
    save();
    updateUI();
    showToast('🗑️ Entry removed');
}

/* ─── EDIT ─── */
function openEdit(id) {
    const e = entries.find(x => x.id === id);
    if (!e) return;
    editId = id;
    document.getElementById('editTitle').value = e.title;
    document.getElementById('editAmount').value = e.amount;
    document.getElementById('editType').value = e.kind + '-' + e.cat;
    document.getElementById('editModal').classList.add('open');
}
function closeModal() {
    document.getElementById('editModal').classList.remove('open');
    editId = null;
}
function saveEdit() {
    const title = document.getElementById('editTitle').value.trim();
    const amount = parseFloat(document.getElementById('editAmount').value);
    const type = document.getElementById('editType').value;
    if (!title || isNaN(amount) || amount <= 0) { showToast('⚠️ Please fill all fields'); return; }
    const [kind, cat] = type.split('-');
    const idx = entries.findIndex(x => x.id === editId);
    if (idx > -1) Object.assign(entries[idx], { title, amount, kind, cat });
    save();
    updateUI();
    closeModal();
    showToast('✏️ Entry updated');
}
// close on overlay click
document.getElementById('editModal').addEventListener('click', function (e) {
    if (e.target === this) closeModal();
});

/* ─── FILTER ─── */
function setFilter(f, btn) {
    currentFilter = f;
    document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    renderList();
}

/* ─── RENDER ─── */
function updateUI() {
    const totalIncome = entries.filter(e => e.kind === 'income').reduce((s, e) => s + e.amount, 0);
    const totalExpenses = entries.filter(e => e.kind === 'expense').reduce((s, e) => s + e.amount, 0);
    const effectiveBudget = budget + totalIncome;
    const balance = effectiveBudget - totalExpenses;

    document.getElementById('totalBudgetDisplay').textContent = 'PKR ' + fmt(effectiveBudget);
    document.getElementById('totalExpensesDisplay').textContent = 'PKR ' + fmt(totalExpenses);

    const bEl = document.getElementById('balanceDisplay');
    bEl.textContent = 'PKR ' + fmt(balance);
    bEl.className = 'balance-value ' + (balance > 0 ? 'positive' : balance < 0 ? 'negative' : 'neutral');

    // Progress bar
    const pw = document.getElementById('progressWrap');
    if (effectiveBudget > 0) {
        pw.style.display = 'block';
        const pct = Math.min((totalExpenses / effectiveBudget) * 100, 100);
        const fill = document.getElementById('progressFill');
        fill.style.width = pct + '%';
        fill.className = 'progress-fill' + (pct >= 90 ? ' danger' : pct >= 70 ? ' warn' : '');
        document.getElementById('progressPct').textContent = Math.round(pct) + '%';
    } else {
        pw.style.display = 'none';
    }

    renderList();
}

function renderList() {
    const list = document.getElementById('expenseList');
    let filtered = entries;
    if (currentFilter !== 'all') filtered = entries.filter(e => e.kind === currentFilter);

    document.getElementById('listCount').textContent = filtered.length + ' entr' + (filtered.length === 1 ? 'y' : 'ies');

    if (filtered.length === 0) {
        list.innerHTML = `<div class="empty-state">
        <div class="empty-icon">${currentFilter === 'income' ? '💵' : '🗂️'}</div>
        <div class="empty-text">No ${currentFilter === 'all' ? '' : currentFilter + ' '}entries yet.</div>
      </div>`;
        return;
    }

    const catInfo = {
        food: ['🍔', '#b45309'], transport: ['🚗', '#1d4ed8'], health: ['💊', '#15803d'],
        entertainment: ['🎬', '#be185d'], shopping: ['🛍', '#7c3aed'],
        bills: ['🧾', '#b91c1c'], income: ['💵', '#15803d'], other: ['📦', '#475569']
    };
    const catColors = {
        food: '#f59e0b', transport: '#3b82f6', health: '#22c55e',
        entertainment: '#ec4899', shopping: '#8b5cf6', bills: '#ef4444',
        income: '#22c55e', other: '#94a3b8'
    };

    list.innerHTML = filtered.map(e => {
        const info = catInfo[e.cat] || ['📦', '#475569'];
        const color = catColors[e.cat] || '#94a3b8';
        return `<div class="expense-item" id="item-${e.id}">
        <div class="expense-stripe" style="background:${color}"></div>
        <div style="font-size:18px">${info[0]}</div>
        <div class="expense-info">
          <div class="expense-title">${escHtml(e.title)}</div>
          <div class="expense-meta">${e.date} · ${e.cat.charAt(0).toUpperCase() + e.cat.slice(1)}</div>
        </div>
        <div class="expense-amount${e.kind === 'income' ? ' income' : ''}">
          ${e.kind === 'income' ? '+' : '-'} ${fmt(e.amount)}
        </div>
        <div class="expense-actions">
          <button class="icon-btn edit" title="Edit" onclick="openEdit(${e.id})">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="icon-btn delete" title="Delete" onclick="deleteEntry(${e.id})">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
          </button>
        </div>
      </div>`;
    }).join('');
}

/* ─── HELPERS ─── */
function save() { localStorage.setItem('bf_entries', JSON.stringify(entries)); }
function fmt(n) { return n.toLocaleString('en-PK', { maximumFractionDigits: 0 }); }
function escHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

let toastTimer;
function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}

// keyboard shortcuts
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Enter' && document.getElementById('editModal').classList.contains('open')) saveEdit();
});
