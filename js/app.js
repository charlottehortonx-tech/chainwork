// app.js — Main application logic

// ===================== STATE =====================
const S = {
  wallet: null,
  role: null,
  approved: false,
  projects: Storage.getProjects(),
  earnings: 1250,
  appliedTasks: [],
};

function allTasks() {
  return S.projects.flatMap(p => p.tasks.map(t => ({ ...t, projectName: p.name, projectId: p.id })));
}

function saveState() {
  Storage.saveProjects(S.projects);
}

// ===================== TOAST =====================
function toast(msg, type = 'info') {
  const el = document.createElement('div');
  const icons = { info: 'ℹ️', success: '✅', error: '❌', warn: '⚠️' };
  el.className = 'toast-item';
  el.innerHTML = `${icons[type] || '💬'} ${msg}`;
  document.getElementById('toast').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ===================== MODALS =====================
function showOverlay(html) {
  document.getElementById('modal-content').innerHTML = html;
  document.getElementById('overlay').classList.remove('hidden');
}
function closeOverlay(e) {
  if (e && e.target !== document.getElementById('overlay')) return;
  document.getElementById('overlay').classList.add('hidden');
}
function closeModal() { document.getElementById('overlay').classList.add('hidden'); }

// ===================== WALLET =====================
function showConnectModal() {
  const hasMetaMask = Wallet.isInstalled();
  const hasFirebase = !!window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.apiKey !== 'YOUR_API_KEY';
  showOverlay(`
    <button class="modal-close" onclick="closeModal()">✕</button>
    <div class="modal-title">🔗 Get Started on ChainWork</div>
    <div class="muted text-sm mb24">Sign in with Google or connect your crypto wallet</div>
    <div class="flex col gap8">
      <div class="card pointer google-btn" style="padding:1rem;${hasFirebase ? '' : 'opacity:.5'}" onclick="loginWithGoogle()">
        <div class="flex center gap12">
          <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
          <span class="bold">Continue with Google</span>
          ${!hasFirebase ? '<span class="muted text-xs">Setup required</span>' : ''}
        </div>
      </div>
      <div class="divider" style="margin:.5rem 0"></div>
      <div class="card pointer" style="padding:1rem;${hasMetaMask ? '' : 'opacity:.5'}" onclick="connectWallet('metamask')">
        <div class="flex center between">
          <span class="bold">MetaMask 🦊</span>
          <span class="muted text-xs">${hasMetaMask ? 'Detected ✓' : 'Not installed'}</span>
        </div>
      </div>
      <div class="card pointer" style="padding:1rem" onclick="connectWallet('demo')">
        <div class="flex center between">
          <span class="bold">Demo Mode 🧪</span>
          <span class="muted text-xs">No wallet needed</span>
        </div>
      </div>
    </div>
  `);
}

async function loginWithGoogle() {
  const hasFirebase = !!window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.apiKey !== 'YOUR_API_KEY';
  if (!hasFirebase) {
    toast('Firebase not configured yet. See firebase-config.js', 'warn');
    return;
  }
  try {
    await Auth.loginWithGoogle();
    // Do NOT call closeModal() here — onAuthStateChanged fires first and opens
    // the 8-digit code modal; calling closeModal() would immediately close it.
  } catch (err) {
    toast(err.message || 'Google login failed', 'error');
  }
}

function onGoogleLoginSuccess(user) {
  S.wallet = user.email;
  const avatar = document.getElementById('google-avatar');
  const name = document.getElementById('google-name');
  const googleUser = document.getElementById('google-user');
  const connectBtn = document.getElementById('connect-btn');
  const walletDisplay = document.getElementById('wallet-display');

  if (avatar) { avatar.src = user.photoURL || ''; }
  if (name) { name.textContent = user.displayName?.split(' ')[0] || user.email; }
  if (googleUser) { googleUser.style.display = 'flex'; googleUser.classList.remove('hidden'); }
  if (connectBtn) connectBtn.style.display = 'none';
  if (walletDisplay) walletDisplay.style.display = 'none';

  // Returning user — restore their session
  const saved = Storage.getUser(user.email);
  if (saved && saved.role && saved.approved) {
    S.role = saved.role;
    S.approved = true;
    S.appliedTasks = saved.appliedTasks || [];
    updateNavBadge();
    if (S.role === 'team') {
      showPage('team');
      teamTab('pending', document.querySelector('#page-team .sidebar-item'));
    } else {
      enterDashboard();
    }
  } else {
    // New user — pick a role
    showRoleModal();
  }
}

function ddSlotInput(el, i) {
  el.value = el.value.replace(/[^0-9]/g, '');
  if (el.value && i < 7) document.getElementById('dd' + (i + 1))?.focus();
  if (i === 7 && el.value) verifyDropdownCode();
}

function ddSlotBack(e, i) {
  if (e.key === 'Backspace' && !e.target.value && i > 0) {
    document.getElementById('dd' + (i - 1))?.focus();
  }
  if (e.key === 'Enter') verifyDropdownCode();
}

function verifyDropdownCode() {
  const code = [0,1,2,3,4,5,6,7].map(i => document.getElementById('dd' + i)?.value || '').join('');
  const errEl = document.getElementById('dd-error');
  if (code.length < 8) { if (errEl) errEl.textContent = 'Fill all 8 digits'; return; }
  if (code === '03880305') {
    S.role = 'team';
    S.approved = true;
    Storage.saveUser(S.wallet, { role: 'team', approved: true, appliedTasks: [] });
    updateNavBadge();
    document.getElementById('profile-menu').classList.add('hidden');
    showPage('team');
    teamTab('pending', document.querySelector('#page-team .sidebar-item'));
    toast('✅ Team access granted!', 'success');
  } else {
    if (errEl) errEl.textContent = '❌ Wrong code';
    [0,1,2,3,4,5,6,7].forEach(i => {
      const el = document.getElementById('dd' + i);
      if (el) { el.value = ''; el.style.borderColor = 'var(--neon3)'; }
    });
    document.getElementById('dd0')?.focus();
  }
}

async function connectWallet(type) {
  if (type === 'metamask') {
    if (!Wallet.isInstalled()) {
      toast('MetaMask not found. Install it at metamask.io', 'error');
      return;
    }
    try {
      const address = await Wallet.connect();
      S.wallet = address;
      document.getElementById('wallet-addr').textContent = Wallet.formatAddress(address);
      document.getElementById('wallet-display').classList.remove('hidden');
      document.getElementById('connect-btn').classList.add('hidden');
      toast('MetaMask connected!', 'success');

      const saved = Storage.getUser(address);
      if (saved && saved.role && saved.approved) {
        S.role = saved.role;
        S.approved = true;
        S.appliedTasks = saved.appliedTasks || [];
        enterDashboard();
        updateNavBadge();
      } else {
        showRoleModal();
      }
    } catch (err) {
      toast(err.message || 'Connection failed', 'error');
    }
  } else {
    // Demo mode
    S.wallet = '0x' + Math.random().toString(16).slice(2, 6).toUpperCase() + '...' + Math.random().toString(16).slice(2, 6).toUpperCase();
    document.getElementById('wallet-addr').textContent = S.wallet;
    document.getElementById('wallet-display').classList.remove('hidden');
    document.getElementById('connect-btn').classList.add('hidden');
    toast('Demo wallet connected', 'success');
    showRoleModal();
  }
}

function showRoleModal() {
  showOverlay(`
    <button class="modal-close" onclick="closeModal()">✕</button>
    <div class="modal-title">👤 Choose Your Role</div>
    <div class="muted text-sm mb24">Select how you want to use ChainWork. You can request a role change later.</div>
    <div class="flex col gap12">
      <div class="card pointer" style="padding:1.5rem;border-color:rgba(0,245,255,.1)" onclick="selectRole('freelancer')">
        <div class="flex center gap12">
          <div style="font-size:2rem">💼</div>
          <div><div class="bold text-lg">Freelancer</div><div class="muted text-sm mt4">Find work, complete tasks, earn USDC directly to your wallet.</div></div>
        </div>
      </div>
      <div class="card pointer" style="padding:1.5rem;border-color:rgba(123,47,255,.1)" onclick="selectRole('owner')">
        <div class="flex center gap12">
          <div style="font-size:2rem">🏢</div>
          <div><div class="bold text-lg">Project Owner</div><div class="muted text-sm mt4">Post projects, create tasks, and manage your team via escrow.</div></div>
        </div>
      </div>
    </div>
  `);
}

function selectRole(role) {
  S.role = role;
  closeModal();
  showPage('pending');
  document.getElementById('pending-role-txt').textContent = role === 'owner' ? 'Project Owner' : 'Freelancer';
  if (S.wallet) Storage.saveUser(S.wallet, { role, approved: false, appliedTasks: [], displayName: Auth.getDisplayName() || S.wallet });
  toast('Role request submitted for approval', 'info');
}

function simulateApproval() {
  S.approved = true;
  if (S.wallet && !S.wallet.includes('...0')) {
    Storage.saveUser(S.wallet, { role: S.role, approved: true, appliedTasks: S.appliedTasks });
  }
  toast('✅ Role approved! Welcome to ChainWork', 'success');
  enterDashboard();
  updateNavBadge();
}

function enterDashboard() {
  if (S.role === 'owner') {
    showPage('owner');
    ownerTab('overview', document.querySelector('#page-owner .sidebar-item'));
  } else {
    showPage('freelancer');
    freelancerTab('overview', document.querySelector('#page-freelancer .sidebar-item'));
  }
}

function updateNavBadge() {
  const b = document.getElementById('nav-role-badge');
  const r = document.getElementById('profile-role-label');
  if (S.role === 'team') {
    b.innerHTML = '<span class="badge badge-red">Team Admin</span>';
    if (r) { r.textContent = 'Team Admin'; r.className = 'badge badge-red'; r.style.marginTop = '4px'; r.style.fontSize = '.65rem'; }
  } else if (S.role === 'owner') {
    b.innerHTML = '<span class="badge badge-purple">Project Owner</span>';
    if (r) { r.textContent = 'Project Owner'; r.className = 'badge badge-purple'; r.style.marginTop = '4px'; r.style.fontSize = '.65rem'; }
  } else if (S.role === 'freelancer') {
    b.innerHTML = '<span class="badge badge-blue">Freelancer</span>';
    if (r) { r.textContent = 'Freelancer'; r.className = 'badge badge-blue'; r.style.marginTop = '4px'; r.style.fontSize = '.65rem'; }
  } else {
    b.innerHTML = '';
    if (r) r.textContent = '';
  }
}

function logout() {
  S.wallet = null; S.role = null; S.approved = false;
  Wallet.disconnect();
  Auth.logout();
  const gu = document.getElementById('google-user');
  if (gu) { gu.style.display = 'none'; gu.classList.add('hidden'); }
  document.getElementById('wallet-display').style.display = 'none';
  const cb = document.getElementById('connect-btn');
  if (cb) { cb.style.display = ''; cb.classList.remove('hidden'); }
  document.getElementById('nav-role-badge').innerHTML = '';
  document.getElementById('profile-menu').classList.add('hidden');
  showPage('landing');
  toast('Disconnected', 'warn');
}

function showPage(p) {
  ['landing', 'pending', 'owner', 'freelancer', 'team'].forEach(id => {
    const el = document.getElementById('page-' + id);
    if (id === p) { el.classList.remove('hidden'); el.style.display = ''; }
    else { el.classList.add('hidden'); el.style.display = 'none'; }
  });
  if (p === 'pending') { document.getElementById('page-pending').style.display = 'flex'; }
}

function scrollToFeatures() { document.getElementById('features-section').scrollIntoView({ behavior: 'smooth' }); }

// ===================== THEME =====================
function toggleTheme() {
  const isDark = document.body.getAttribute('data-theme') !== 'light';
  document.body.setAttribute('data-theme', isDark ? 'light' : 'dark');
  document.getElementById('theme-toggle').textContent = isDark ? '🌙' : '☀️';
  localStorage.setItem('cw_theme', isDark ? 'light' : 'dark');
}
(function() {
  const saved = localStorage.getItem('cw_theme');
  if (saved === 'light') {
    document.body.setAttribute('data-theme', 'light');
    document.addEventListener('DOMContentLoaded', () => {
      const btn = document.getElementById('theme-toggle');
      if (btn) btn.textContent = '☀️';
    });
  }
})();

// ===================== PROFILE DROPDOWN =====================
function toggleProfileMenu() {
  const menu = document.getElementById('profile-menu');
  menu.classList.toggle('hidden');
  // Hide team code section if already team
  const codeSection = document.getElementById('dd-slots');
  if (codeSection) {
    codeSection.closest('div[style*="padding"]').style.display = S.role === 'team' ? 'none' : '';
  }
}

function switchAccount() {
  document.getElementById('profile-menu').classList.add('hidden');
  logout();
  setTimeout(() => showConnectModal(), 300);
}

function goToDashboard() {
  document.getElementById('profile-menu').classList.add('hidden');
  if (S.role === 'team') {
    showPage('team');
    teamTab('pending', document.querySelector('#page-team .sidebar-item'));
  } else {
    enterDashboard();
  }
}

// Close dropdown when clicking outside
document.addEventListener('click', function(e) {
  const menu = document.getElementById('profile-menu');
  const trigger = document.querySelector('.profile-trigger');
  if (menu && !menu.classList.contains('hidden') && !menu.contains(e.target) && !trigger?.contains(e.target)) {
    menu.classList.add('hidden');
  }
});

// ===================== OWNER TABS =====================
function ownerTab(tab, el) {
  document.querySelectorAll('#page-owner .sidebar-item').forEach(i => i.classList.remove('active'));
  if (el) el.classList.add('active');
  const m = document.getElementById('owner-main');
  if (tab === 'overview') m.innerHTML = ownerOverview();
  else if (tab === 'projects') m.innerHTML = ownerProjects();
  else if (tab === 'create') m.innerHTML = ownerCreate();
  else if (tab === 'escrow') m.innerHTML = ownerEscrow();
  else if (tab === 'reviews') m.innerHTML = ownerReviews();
}

function ownerOverview() {
  const tasks = allTasks();
  const open = tasks.filter(t => t.status === 'open').length;
  const review = tasks.filter(t => t.status === 'under_review').length;
  const done = tasks.filter(t => t.status === 'completed').length;
  return `
    <div class="mb24"><div class="text-2xl bold">Good day 👋</div><div class="muted text-sm mt4">Here's your project overview</div></div>
    <div class="stats-grid">
      <div class="stat-card" style="--grad:linear-gradient(90deg,#7b2fff,#00f5ff)"><div class="muted text-xs">TOTAL PROJECTS</div><div class="stat-val neon2">${S.projects.length}</div></div>
      <div class="stat-card" style="--grad:linear-gradient(90deg,#00f5ff,#00e676)"><div class="muted text-xs">OPEN TASKS</div><div class="stat-val neon">${open}</div></div>
      <div class="stat-card" style="--grad:linear-gradient(90deg,#ffd600,#ff6d00)"><div class="muted text-xs">IN REVIEW</div><div class="stat-val yellow">${review}</div></div>
      <div class="stat-card" style="--grad:linear-gradient(90deg,#00e676,#00bfa5)"><div class="muted text-xs">COMPLETED</div><div class="stat-val green">${done}</div></div>
    </div>
    <div class="text-lg bold mb16">Recent Tasks</div>
    <div class="tasks-grid">${tasks.slice(0, 4).map(t => taskCard(t, 'owner')).join('')}</div>
  `;
}

function ownerProjects() {
  return `
    <div class="flex center between mb24">
      <div><div class="text-2xl bold">My Projects</div><div class="muted text-sm mt4">Manage your projects and tasks</div></div>
      <button class="btn btn-primary" onclick="ownerTab('create',null)">➕ New Project</button>
    </div>
    ${S.projects.map(p => `
      <div class="card mb16">
        <div class="flex center between mb12">
          <div><div class="bold text-lg">${p.name}</div><div class="muted text-sm">${p.desc}</div></div>
          <span class="badge badge-purple">${p.category}</span>
        </div>
        <div class="flex gap8 mb12 wrap">
          <span class="badge badge-blue">${p.tasks.length} tasks</span>
          <span class="badge badge-green">${p.tasks.filter(t => t.status === 'completed').length} done</span>
          <span class="badge badge-yellow">${p.tasks.filter(t => t.status === 'under_review').length} in review</span>
        </div>
        <div class="tasks-grid mt12">${p.tasks.map(t => taskCard({ ...t, projectName: p.name }, 'owner')).join('')}</div>
        <button class="btn btn-ghost btn-sm mt12" onclick="showCreateTask(${p.id})">➕ Add Task to ${p.name}</button>
      </div>
    `).join('')}
  `;
}

function ownerCreate() {
  return `
    <div class="mb24"><div class="text-2xl bold">Create Project</div><div class="muted text-sm mt4">Launch a new project and add tasks</div></div>
    <div class="card" style="max-width:600px">
      <div class="bold mb16">Project Details</div>
      <div class="flex col gap12">
        <div><label>Project Name</label><input class="input" id="pname" placeholder="e.g. DeFi Yield Aggregator"/></div>
        <div><label>Description</label><textarea class="input" id="pdesc" placeholder="Describe your project..."></textarea></div>
        <div class="form-grid">
          <div><label>Category</label><select class="input" id="pcat"><option>Web Dev</option><option>Blockchain</option><option>Design</option><option>Marketing</option><option>Data</option></select></div>
          <div><label>Budget (USDC)</label><input class="input" id="pbudget" type="number" placeholder="Total budget"/></div>
        </div>
        <button class="btn btn-primary mt8" onclick="createProject()">🚀 Create Project</button>
      </div>
    </div>
  `;
}

function ownerEscrow() {
  const funded = allTasks().filter(t => t.escrowFunded);
  const total = funded.reduce((a, t) => a + t.price, 0);
  return `
    <div class="mb24"><div class="text-2xl bold">Escrow Wallet</div><div class="muted text-sm mt4">Manage locked funds for tasks</div></div>
    <div class="card mb16 p16" style="background:rgba(0,245,255,.04);border-color:rgba(0,245,255,.15)">
      <div class="text-xs muted mb8">SMART CONTRACT</div>
      <div class="flex center gap8">
        <span class="badge badge-blue">Sepolia Testnet</span>
        <span class="text-sm" style="font-family:monospace">ChainWorkEscrow.sol</span>
      </div>
      <div class="text-xs muted mt8">Deploy your contract via <code>npm run deploy:sepolia</code> to enable on-chain escrow</div>
    </div>
    <div class="stats-grid">
      <div class="stat-card" style="--grad:linear-gradient(90deg,#00e676,#00bfa5)"><div class="muted text-xs">TOTAL LOCKED</div><div class="stat-val green">$${total.toLocaleString()}</div><div class="stat-change">USDC</div></div>
      <div class="stat-card" style="--grad:linear-gradient(90deg,#7b2fff,#00f5ff)"><div class="muted text-xs">FUNDED TASKS</div><div class="stat-val neon2">${funded.length}</div></div>
    </div>
    <div class="card mt16">
      <div class="bold mb16">Escrow Breakdown</div>
      ${allTasks().map(t => `
        <div class="flex center between p12 rounded mb8" style="background:var(--bg3)">
          <div><div class="bold text-sm">${t.title}</div><div class="muted text-xs">${t.projectName}</div></div>
          <div class="flex center gap8">
            <span class="bold green">$${t.price}</span>
            ${t.escrowFunded ? '<span class="badge badge-green">🔐 Funded</span>' : `<button class="btn btn-neon btn-sm" onclick="fundEscrow(${t.id})">Fund</button>`}
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function ownerReviews() {
  const reviews = allTasks().filter(t => t.status === 'under_review');
  return `
    <div class="mb24"><div class="text-2xl bold">📝 Work Reviews</div><div class="muted text-sm mt4">Review submitted work and release payments</div></div>
    ${reviews.length === 0 ? '<div class="card text-center muted">No submissions pending review</div>' :
    reviews.map(t => `
      <div class="card mb16">
        <div class="flex center between mb12">
          <div><div class="bold">${t.title}</div><div class="muted text-xs">${t.projectName}</div></div>
          <span class="badge badge-yellow">⏳ Under Review</span>
        </div>
        <div class="review-box">
          <div class="text-xs muted mb4">SUBMISSION</div>
          <div class="text-sm">${t.submission || 'Work submitted and ready for review.'}</div>
        </div>
        <div class="flex gap8 mt12">
          <button class="btn btn-green" onclick="acceptWork(${t.id})">✅ Accept & Release $${t.price} USDC</button>
          <button class="btn btn-red" onclick="requestRevision(${t.id})">🔄 Request Revision</button>
        </div>
      </div>
    `).join('')}
  `;
}

function taskCard(t, role) {
  const statusMap = { open: 'badge-blue', in_progress: 'badge-purple', under_review: 'badge-yellow', completed: 'badge-green' };
  const statusLabel = { open: 'Open', in_progress: 'In Progress', under_review: 'Under Review', completed: 'Completed' };
  return `
    <div class="task-card" onclick="${role === 'owner' ? 'ownerTaskDetail(' + t.id + ')' : 'freelancerTaskDetail(' + t.id + ')'}">
      <div class="flex center between mb8">
        <span class="badge ${statusMap[t.status] || 'badge-blue'}">${statusLabel[t.status] || t.status}</span>
        <span class="badge badge-purple">${t.category}</span>
      </div>
      <div class="task-title">${t.title}</div>
      <div class="task-desc">${t.desc}</div>
      <div class="task-footer">
        <span class="task-price">$${t.price} USDC</span>
        <span class="muted text-xs">📅 ${t.deadline}</span>
      </div>
      ${t.escrowFunded ? '<div class="escrow-bar mt8"><div class="escrow-fill escrow-active" style="width:100%"></div></div>' : ''}
    </div>
  `;
}

// ===================== FREELANCER TABS =====================
function freelancerTab(tab, el) {
  document.querySelectorAll('#page-freelancer .sidebar-item').forEach(i => i.classList.remove('active'));
  if (el) el.classList.add('active');
  const m = document.getElementById('freelancer-main');
  if (tab === 'overview') m.innerHTML = freelancerOverview();
  else if (tab === 'browse') m.innerHTML = freelancerBrowse();
  else if (tab === 'mytasks') m.innerHTML = freelancerMyTasks();
  else if (tab === 'earnings') m.innerHTML = freelancerEarnings();
}

function freelancerOverview() {
  return `
    <div class="mb24"><div class="text-2xl bold">Welcome 👋</div><div class="muted text-sm mt4">Your freelance dashboard</div></div>
    <div class="stats-grid">
      <div class="stat-card" style="--grad:linear-gradient(90deg,#00e676,#00bfa5)"><div class="muted text-xs">EARNED (USDC)</div><div class="stat-val green">$${S.earnings.toLocaleString()}</div></div>
      <div class="stat-card" style="--grad:linear-gradient(90deg,#7b2fff,#00f5ff)"><div class="muted text-xs">TASKS APPLIED</div><div class="stat-val neon2">${S.appliedTasks.length}</div></div>
      <div class="stat-card" style="--grad:linear-gradient(90deg,#ffd600,#ff6d00)"><div class="muted text-xs">OPEN TASKS</div><div class="stat-val yellow">${allTasks().filter(t => t.status === 'open').length}</div></div>
    </div>
    <div class="text-lg bold mb16 mt8">Available Tasks</div>
    <div class="tasks-grid">${allTasks().filter(t => t.status === 'open').map(t => taskCard(t, 'freelancer')).join('')}</div>
  `;
}

function freelancerBrowse() {
  return `
    <div class="mb24"><div class="text-2xl bold">🔍 Browse Tasks</div><div class="muted text-sm mt4">Find your next opportunity</div></div>
    <div class="card mb16" style="padding:1rem">
      <div class="flex gap12 wrap center">
        <input class="input" style="max-width:280px" id="search-input" placeholder="Search tasks..." oninput="filterTasks()"/>
        <select class="input" style="max-width:160px" id="filter-cat" onchange="filterTasks()">
          <option value="">All Categories</option>
          <option>Blockchain</option><option>Web Dev</option><option>Design</option><option>Backend</option><option>Solidity</option>
        </select>
        <select class="input" style="max-width:160px" id="filter-price" onchange="filterTasks()">
          <option value="">Any Budget</option>
          <option value="0-300">Under $300</option>
          <option value="300-700">$300–$700</option>
          <option value="700-9999">$700+</option>
        </select>
      </div>
    </div>
    <div class="tasks-grid" id="task-list">${allTasks().filter(t => t.status === 'open').map(t => taskCard(t, 'freelancer')).join('')}</div>
  `;
}

function filterTasks() {
  const q = (document.getElementById('search-input')?.value || '').toLowerCase();
  const cat = document.getElementById('filter-cat')?.value || '';
  const pr = document.getElementById('filter-price')?.value || '';
  let tasks = allTasks().filter(t => t.status === 'open');
  if (q) tasks = tasks.filter(t => t.title.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q));
  if (cat) tasks = tasks.filter(t => t.category === cat);
  if (pr) { const [mn, mx] = pr.split('-').map(Number); tasks = tasks.filter(t => t.price >= mn && t.price <= mx); }
  document.getElementById('task-list').innerHTML = tasks.length ? tasks.map(t => taskCard(t, 'freelancer')).join('') : '<div class="muted text-sm">No tasks match your filters</div>';
}

function freelancerMyTasks() {
  const active = allTasks().filter(t => t.status === 'in_progress');
  const review = allTasks().filter(t => t.status === 'under_review');
  return `
    <div class="mb24"><div class="text-2xl bold">💼 My Tasks</div></div>
    <div class="tabs">
      <div class="tab active" onclick="switchFLTab(this,'fl-active')">Active (${active.length})</div>
      <div class="tab" onclick="switchFLTab(this,'fl-review')">In Review (${review.length})</div>
    </div>
    <div id="fl-active">${active.length ? active.map(t => `
      <div class="card mb12">
        <div class="flex center between mb8"><div class="bold">${t.title}</div><span class="badge badge-purple">In Progress</span></div>
        <div class="muted text-sm mb12">${t.desc}</div>
        <div class="flex center between">
          <span class="green bold">$${t.price} USDC</span>
          <button class="btn btn-primary btn-sm" onclick="showSubmitWork(${t.id})">📤 Submit Work</button>
        </div>
      </div>`).join('') : '<div class="muted text-sm">No active tasks</div>'}
    </div>
    <div id="fl-review" class="hidden">${review.length ? review.map(t => `
      <div class="card mb12">
        <div class="flex center between mb8"><div class="bold">${t.title}</div><span class="badge badge-yellow">Under Review</span></div>
        <div class="muted text-sm mb8">${t.desc}</div>
        <div class="muted text-xs">⏳ Awaiting project owner review</div>
      </div>`).join('') : '<div class="muted text-sm">No tasks under review</div>'}
    </div>
  `;
}

function switchFLTab(el, show) {
  document.querySelectorAll('.tabs .tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  ['fl-active', 'fl-review'].forEach(id => {
    const el2 = document.getElementById(id);
    if (el2) el2.classList.toggle('hidden', id !== show);
  });
}

function freelancerEarnings() {
  const txHistory = [
    { task: 'UI/UX Design', amount: 400, date: 'Mar 15', status: 'Paid' },
    { task: 'API Development', amount: 350, date: 'Feb 28', status: 'Paid' },
    { task: 'Logo Design', amount: 250, date: 'Feb 10', status: 'Paid' },
    { task: 'Smart Contract', amount: 250, date: 'Jan 22', status: 'Paid' },
  ];
  return `
    <div class="mb24"><div class="text-2xl bold">💰 Earnings</div></div>
    <div class="stats-grid">
      <div class="stat-card" style="--grad:linear-gradient(90deg,#00e676,#00bfa5)"><div class="muted text-xs">TOTAL EARNED</div><div class="stat-val green">$${S.earnings}</div><div class="stat-change">USDC</div></div>
      <div class="stat-card" style="--grad:linear-gradient(90deg,#7b2fff,#00f5ff)"><div class="muted text-xs">WALLET</div><div class="stat-val neon2" style="font-size:1rem">${S.wallet ? Wallet.formatAddress(S.wallet) || S.wallet : 'Not connected'}</div></div>
    </div>
    <div class="card mt16">
      <div class="bold mb12">Transaction History</div>
      ${txHistory.map(tx => `
        <div class="flex center between p12 rounded mb8" style="background:var(--bg3)">
          <div><div class="bold text-sm">${tx.task}</div><div class="muted text-xs">${tx.date}</div></div>
          <div class="flex center gap8"><span class="green bold">+$${tx.amount}</span><span class="badge badge-green">${tx.status}</span></div>
        </div>
      `).join('')}
    </div>
  `;
}

// ===================== TASK DETAILS =====================
function ownerTaskDetail(id) {
  const t = allTasks().find(x => x.id === id); if (!t) return;
  showOverlay(`
    <button class="modal-close" onclick="closeModal()">✕</button>
    <div class="modal-title">${t.title}</div>
    <div class="flex gap8 mb16 wrap">
      <span class="badge badge-blue">${t.category}</span>
      <span class="badge ${t.status === 'open' ? 'badge-blue' : t.status === 'in_progress' ? 'badge-purple' : t.status === 'under_review' ? 'badge-yellow' : 'badge-green'}">${t.status.replace('_', ' ')}</span>
    </div>
    <div class="muted text-sm mb16" style="line-height:1.7">${t.desc}</div>
    <div class="flex gap12 wrap mb16">
      <div class="card" style="flex:1;min-width:120px"><div class="text-xs muted">BUDGET</div><div class="bold green">$${t.price} USDC</div></div>
      <div class="card" style="flex:1;min-width:120px"><div class="text-xs muted">DEADLINE</div><div class="bold">${t.deadline}</div></div>
      <div class="card" style="flex:1;min-width:120px"><div class="text-xs muted">APPLICANTS</div><div class="bold neon">${t.applicants || 0}</div></div>
    </div>
    ${t.escrowFunded ? '<div class="flex center gap8 p12 rounded mb16" style="background:rgba(0,230,118,.08);border:1px solid rgba(0,230,118,.2)"><span class="green">🔐 Escrow Funded</span><span class="muted text-xs">— Funds locked for this task</span></div>' : ''}
    ${t.submission ? `<div class="review-box"><div class="text-xs muted mb4">FREELANCER SUBMISSION</div><div class="text-sm">${t.submission}</div></div>
    <div class="flex gap8 mt12"><button class="btn btn-green w100" onclick="acceptWork(${t.id});closeModal()">✅ Accept & Release $${t.price} USDC</button></div>` : ''}
  `);
}

function freelancerTaskDetail(id) {
  const t = allTasks().find(x => x.id === id); if (!t) return;
  const applied = S.appliedTasks.includes(id);
  showOverlay(`
    <button class="modal-close" onclick="closeModal()">✕</button>
    <div class="modal-title">${t.title}</div>
    <div class="flex gap8 mb12 wrap">
      <span class="badge badge-blue">${t.category}</span>
      <span class="badge badge-purple">${t.projectName}</span>
    </div>
    <div class="muted text-sm mb16" style="line-height:1.7">${t.desc}</div>
    <div class="flex gap12 wrap mb16">
      <div class="card" style="flex:1;min-width:100px"><div class="text-xs muted">PAYMENT</div><div class="bold green">$${t.price} USDC</div></div>
      <div class="card" style="flex:1;min-width:100px"><div class="text-xs muted">DEADLINE</div><div class="bold">${t.deadline}</div></div>
    </div>
    <div class="p12 rounded mb16" style="background:rgba(0,245,255,.05);border:1px solid rgba(0,245,255,.15)">
      <div class="text-xs muted mb4">ESCROW PROTECTION</div>
      <div class="text-sm">💡 Payment of <span class="green bold">$${t.price} USDC</span> is locked in escrow. You'll receive it instantly upon work acceptance.</div>
    </div>
    ${applied
      ? '<button class="btn btn-ghost w100" disabled style="opacity:.5">✓ Already Applied</button>'
      : `<button class="btn btn-primary w100 btn-lg" onclick="applyTask(${id})">⚡ Accept This Task</button>`
    }
  `);
}

function applyTask(id) {
  S.appliedTasks.push(id);
  if (S.wallet) Storage.saveUser(S.wallet, { role: S.role, approved: true, appliedTasks: S.appliedTasks });
  closeModal();
  toast('Task accepted! Check My Tasks for details', 'success');
}

function showCreateTask(projectId) {
  showOverlay(`
    <button class="modal-close" onclick="closeModal()">✕</button>
    <div class="modal-title">➕ Create New Task</div>
    <div class="flex col gap12">
      <div><label>Task Title</label><input class="input" id="t-title" placeholder="e.g. Implement Login Page"/></div>
      <div><label>Description</label><textarea class="input" id="t-desc" placeholder="Describe requirements..."></textarea></div>
      <div class="form-grid">
        <div><label>Category</label><select class="input" id="t-cat"><option>Blockchain</option><option>Web Dev</option><option>Design</option><option>Backend</option><option>Solidity</option></select></div>
        <div><label>Budget (USDC)</label><input class="input" id="t-price" type="number" placeholder="500"/></div>
      </div>
      <div><label>Deadline</label><input class="input" id="t-deadline" type="date"/></div>
      <button class="btn btn-primary mt8" onclick="createTask(${projectId})">🚀 Create & Fund Escrow</button>
    </div>
  `);
}

function createTask(pid) {
  const title = document.getElementById('t-title').value;
  const desc = document.getElementById('t-desc').value;
  const price = Number(document.getElementById('t-price').value) || 500;
  const cat = document.getElementById('t-cat').value;
  const deadline = document.getElementById('t-deadline').value || '2026-05-01';
  if (!title) { toast('Please enter a task title', 'warn'); return; }
  const proj = S.projects.find(p => p.id === pid);
  if (proj) {
    proj.tasks.push({ id: Date.now(), title, desc: desc || 'Task description', price, category: cat, deadline, status: 'open', applicants: 0, escrowFunded: true });
    saveState();
    closeModal();
    toast('Task created & escrow funded!', 'success');
    ownerTab('projects', null);
  }
}

function createProject() {
  const name = document.getElementById('pname').value;
  const desc = document.getElementById('pdesc').value;
  const cat = document.getElementById('pcat').value;
  if (!name) { toast('Enter a project name', 'warn'); return; }
  S.projects.push({ id: Date.now(), name, desc: desc || 'Project description', category: cat, tasks: [] });
  saveState();
  toast('Project created!', 'success');
  ownerTab('projects', null);
}

function acceptWork(taskId) {
  const task = allTasks().find(t => t.id === taskId);
  if (task) {
    task.status = 'completed';
    task.paidAt = 'Today';
    saveState();
    toast(`✅ Work accepted! $${task.price} USDC released to freelancer`, 'success');
    ownerTab('reviews', null);
  }
}

function requestRevision(taskId) {
  const task = allTasks().find(t => t.id === taskId);
  if (task) {
    task.status = 'in_progress';
    saveState();
    toast('Revision requested. Freelancer notified.', 'warn');
    ownerTab('reviews', null);
  }
}

function fundEscrow(id) {
  const t = allTasks().find(x => x.id === id);
  if (t) { t.escrowFunded = true; saveState(); toast('Escrow funded!', 'success'); ownerTab('escrow', null); }
}

function showSubmitWork(id) {
  const t = allTasks().find(x => x.id === id); if (!t) return;
  showOverlay(`
    <button class="modal-close" onclick="closeModal()">✕</button>
    <div class="modal-title">📤 Submit Work</div>
    <div class="muted text-sm mb16">${t.title}</div>
    <div class="flex col gap12">
      <div><label>Work Description / Notes</label><textarea class="input" id="sub-desc" placeholder="Describe what you completed, include links, notes for reviewer..."></textarea></div>
      <div><label>Delivery Link (GitHub, Figma, Drive, etc.)</label><input class="input" id="sub-link" placeholder="https://..."/></div>
      <button class="btn btn-primary mt8" onclick="submitWork(${id})">📤 Submit for Review</button>
    </div>
  `);
}

function submitWork(id) {
  const desc = document.getElementById('sub-desc').value;
  const link = document.getElementById('sub-link').value;
  const t = allTasks().find(x => x.id === id);
  if (t) {
    t.status = 'under_review';
    t.submission = (desc || 'Work completed') + ' ' + (link ? 'Link: ' + link : '');
    saveState();
    closeModal();
    toast('Work submitted! Awaiting review.', 'success');
    freelancerTab('mytasks', null);
  }
}

// ===================== TEAM DASHBOARD =====================
function teamTab(tab, el) {
  document.querySelectorAll('#page-team .sidebar-item').forEach(i => i.classList.remove('active'));
  if (el) el.classList.add('active');
  const m = document.getElementById('team-main');
  if (tab === 'pending') m.innerHTML = teamPending();
  else if (tab === 'members') m.innerHTML = teamMembers();
}

function removeAllUsers() {
  if (!confirm('Remove ALL registered accounts? This cannot be undone.')) return;
  Storage.getAllUsers().filter(u => u.role !== 'team').forEach(u => Storage.removeUser(u.address));
  toast('All accounts removed', 'warn');
  teamTab('pending', document.querySelector('#page-team .sidebar-item'));
}

function teamPending() {
  const users = Storage.getAllUsers().filter(u => !u.approved && u.role !== 'team');
  return `
    <div class="flex center between mb24">
      <div><div class="text-2xl bold">⏳ Pending Approvals</div><div class="muted text-sm mt4">Users waiting for role approval</div></div>
      <button class="btn btn-red btn-sm" onclick="removeAllUsers()">🗑 Remove All Accounts</button>
    </div>
    ${users.length === 0 ? '<div class="card text-center muted p24">No pending requests</div>' :
    users.map(u => `
      <div class="card mb12">
        <div class="flex center between">
          <div>
            <div class="bold">${u.displayName || u.address}</div>
            <div class="muted text-xs mt4">${u.address}</div>
            <div class="mt8"><span class="badge ${u.role === 'owner' ? 'badge-purple' : 'badge-blue'}">${u.role === 'owner' ? 'Project Owner' : 'Freelancer'}</span></div>
          </div>
          <div class="flex gap8">
            <button class="btn btn-green btn-sm" onclick="approveUser('${u.address}','${u.role}')">✅ Accept</button>
            <button class="btn btn-red btn-sm" onclick="removeUser('${u.address}','pending')">🗑 Remove</button>
          </div>
        </div>
      </div>
    `).join('')}
  `;
}

function teamMembers() {
  const users = Storage.getAllUsers().filter(u => u.approved && u.role !== 'team');
  return `
    <div class="flex center between mb24">
      <div><div class="text-2xl bold">👥 Active Members</div><div class="muted text-sm mt4">Approved owners and freelancers</div></div>
      <button class="btn btn-red btn-sm" onclick="removeAllUsers()">🗑 Remove All Accounts</button>
    </div>
    ${users.length === 0 ? '<div class="card text-center muted p24">No active members yet</div>' :
    users.map(u => `
      <div class="card mb12">
        <div class="flex center between">
          <div>
            <div class="bold">${u.displayName || u.address}</div>
            <div class="muted text-xs mt4">${u.address}</div>
            <div class="mt8"><span class="badge ${u.role === 'owner' ? 'badge-purple' : 'badge-blue'}">${u.role === 'owner' ? 'Project Owner' : 'Freelancer'}</span></div>
          </div>
          <button class="btn btn-red btn-sm" onclick="removeUser('${u.address}','members')">🗑 Remove</button>
        </div>
      </div>
    `).join('')}
  `;
}

function approveUser(address, role) {
  Storage.saveUser(address, { role, approved: true, appliedTasks: [] });
  toast(`✅ User approved as ${role}`, 'success');
  teamTab('pending', document.querySelector('#page-team .sidebar-item'));
}

function removeUser(address, tab) {
  Storage.removeUser(address);
  toast('User removed', 'warn');
  teamTab(tab, document.querySelector(`#page-team .sidebar-item${tab === 'members' ? ':nth-child(2)' : ''}`));
}

// ===================== INIT =====================
Auth.init();
showPage('landing');
