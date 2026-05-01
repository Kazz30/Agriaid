// ===========================
// Super Admin Portal Logic
// ===========================

// ---------------------------
// Dashboard Page
// ---------------------------
window.loadSuperAdminDashboard = async function () {
    const currentUser = AgriAidAuth.requireAuth(['superadmin']);
    if (!currentUser) return;

    let users = [];
    try {
        const response = await AgriAidAPI.getUsers();
        users = response?.data || [];
    } catch (error) {
        console.error('Failed to load users:', error);
    }

    const orders = AgriAidUtils.getLocalData('agriaid_orders', []);
    const admins = users.filter(u => u.role === 'admin');
    const pendingAdmins = admins.filter(u => !u.verified);
    const platformUsers = users.filter(u => u.role === 'farmer' || u.role === 'buyer');
    const totalGMV = orders.filter(o => o.status === 'completed').reduce((s, o) => s + (o.total || 0), 0);

    setText('totalAdmins', admins.length);
    setText('totalGlobalUsers', platformUsers.length);
    setText('globalGMV', AgriAidUtils.formatPrice(totalGMV));
    setText('pendingAdmins', pendingAdmins.length);

    renderDashboardMAOs(admins);
    renderDashboardOrders(orders);
    renderFullOrderTable(orders, users);
};

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}

function renderDashboardMAOs(admins) {
    const container = document.getElementById('topMAOs');
    if (!container) return;
    if (!admins.length) {
        container.innerHTML = '<p style="color:#475569;text-align:center;padding:16px 0;">No MAO accounts found.</p>';
        return;
    }
    container.innerHTML = admins.map(a => `
        <div class="sa-mao-item">
            <div class="sa-mao-avatar">${a.name.charAt(0)}</div>
            <div style="flex:1;">
                <div class="sa-mao-name">${a.name}</div>
                <div class="sa-mao-email">${a.email}</div>
            </div>
            <span class="sa-badge ${a.verified ? 'green' : 'amber'}">${a.verified ? 'Active' : 'Pending'}</span>
        </div>
    `).join('');
}

function renderDashboardOrders(orders) {
    const tbody = document.getElementById('globalTransactions');
    if (!tbody) return;
    if (!orders.length) {
        tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:#475569;">No orders</td></tr>';
        return;
    }
    tbody.innerHTML = orders.slice(0, 5).map(o => `
        <tr>
            <td style="font-family:monospace; font-size:0.78rem;">${o.id.substring(0, 10)}…</td>
            <td style="color:#f1f5f9; font-weight:600;">${AgriAidUtils.formatPrice(o.total)}</td>
            <td><span class="sa-badge ${o.status === 'completed' ? 'green' : o.status === 'pending' ? 'amber' : 'blue'}">${AgriAidUtils.capitalize(o.status)}</span></td>
        </tr>
    `).join('');
}

function renderFullOrderTable(orders, users) {
    const tbody = document.getElementById('globalTransactionsFull');
    if (!tbody) return;
    if (!orders.length) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#475569;padding:32px;">No transactions found</td></tr>';
        return;
    }
    tbody.innerHTML = orders.map(o => `
        <tr>
            <td style="font-family:monospace; font-size:0.78rem; color:#64748b;">${o.id.substring(0, 12)}</td>
            <td style="color:#f1f5f9;">${o.buyerName || '—'}</td>
            <td style="color:#94a3b8;">${o.farmerName || '—'}</td>
            <td style="color:#f1f5f9; font-weight:700;">${AgriAidUtils.formatPrice(o.total)}</td>
            <td><span class="sa-badge ${o.status === 'completed' ? 'green' : o.status === 'pending' ? 'amber' : 'blue'}">${AgriAidUtils.capitalize(o.status)}</span></td>
            <td style="color:#64748b;">${AgriAidUtils.formatDate(o.createdAt)}</td>
        </tr>
    `).join('');
}

// ---------------------------
// MAO Management Page
// ---------------------------
window.loadMAOManagement = async function () {
    const currentUser = AgriAidAuth.requireAuth(['superadmin']);
    if (!currentUser) return;

    let users = [];
    try {
        const response = await AgriAidAPI.getUsers();
        users = response?.data || [];
    } catch (error) {
        console.error('Failed to load MAO users:', error);
    }

    renderMAOTable(users);
};

function renderMAOTable(users) {
    const admins = users.filter(u => u.role === 'admin');
    const tbody = document.getElementById('maoTableBody');
    const count = document.getElementById('maoCount');
    if (count) count.textContent = `${admins.length} account${admins.length !== 1 ? 's' : ''}`;
    if (!tbody) return;

    if (!admins.length) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:48px;color:#475569;">
            <i class="ri-shield-user-line" style="font-size:2rem; display:block; margin-bottom:8px;"></i>
            No MAO accounts yet. Create one using the button above.
        </td></tr>`;
        return;
    }

    tbody.innerHTML = admins.map(admin => `
        <tr>
            <td>
                <div class="sa-table-user">
                    <div class="sa-table-avatar" style="background: linear-gradient(135deg,#3b82f6,#1d4ed8);">${admin.name.charAt(0)}</div>
                    <div>
                        <div class="sa-table-name">${admin.name}</div>
                        <div class="sa-table-email">${admin.email}</div>
                    </div>
                </div>
            </td>
            <td style="color:#94a3b8;">${admin.address || 'Municipal Office'}</td>
            <td style="color:#64748b;">${AgriAidUtils.formatDate(admin.createdAt)}</td>
            <td><span class="sa-badge ${admin.verified ? 'green' : 'amber'}">${admin.verified ? 'Active' : 'Pending'}</span></td>
            <td>
                <div style="display:flex; gap:6px; align-items:center;">
                    ${!admin.verified ? `<button class="sa-btn-icon approve" onclick="approveMAO('${admin.id}')" title="Verify Account"><i class="ri-check-line"></i></button>` : ''}
                    <button class="sa-btn-icon del" onclick="deleteAccount('${admin.id}')" title="Delete Account"><i class="ri-delete-bin-line"></i></button>
                </div>
            </td>
        </tr>
    `).join('');
}

window.approveMAO = async function (id) {
    if (!confirm('Activate this MAO account?')) return;

    try {
        await AgriAidAPI.verifyUser(id);
        AgriAidAuth.showAlert('success', 'Activated', 'MAO account is now active.');
        await window.loadMAOManagement();
    } catch (error) {
        console.error('Approve MAO error:', error);
        AgriAidAuth.showAlert('error', 'Activation Failed', error.message || 'Unable to activate this account.');
    }
};

window.deleteAccount = async function (id) {
    if (!confirm('Permanently delete this account? This action cannot be undone.')) return;

    try {
        await AgriAidAPI.deleteUser(id);
        AgriAidAuth.showAlert('info', 'Deleted', 'Account removed from the system.');
        await window.loadMAOManagement();
    } catch (error) {
        console.error('Delete account error:', error);
        AgriAidAuth.showAlert('error', 'Delete Failed', error.message || 'Unable to delete this account.');
    }
};

// ---------------------------
// Global Users Page
// ---------------------------
window.loadGlobalUsers = async function () {
    const currentUser = AgriAidAuth.requireAuth(['superadmin']);
    if (!currentUser) return;

    let users = [];
    try {
        const response = await AgriAidAPI.getUsers();
        users = response?.data || [];
    } catch (error) {
        console.error('Failed to load global users:', error);
    }

    const platformUsers = users.filter(u => u.role === 'farmer' || u.role === 'buyer');
    const farmers = platformUsers.filter(u => u.role === 'farmer');
    const buyers = platformUsers.filter(u => u.role === 'buyer');
    const pending = platformUsers.filter(u => !u.verified);

    setText('totalFarmers', farmers.length);
    setText('totalBuyers', buyers.length);
    setText('totalPending', pending.length);

    renderGlobalUserTable(platformUsers);
};

function renderGlobalUserTable(users) {
    const tbody = document.getElementById('globalUserTableBody');
    if (!tbody) return;

    if (!users.length) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:48px;color:#475569;">No users found.</td></tr>';
        return;
    }

    tbody.innerHTML = users.map(user => {
        const avatarClass = user.role === 'farmer' ? 'sa-table-avatar-farmer' : 'sa-table-avatar-buyer';
        const roleColor = user.role === 'farmer' ? 'green' : 'blue';
        return `
            <tr>
                <td>
                    <div class="sa-table-user">
                        <div class="${avatarClass}">${user.name.charAt(0)}</div>
                        <div>
                            <div class="sa-table-name">${user.name}</div>
                            <div class="sa-table-email">${user.email}</div>
                        </div>
                    </div>
                </td>
                <td><span class="sa-badge ${roleColor}">${AgriAidUtils.capitalize(user.role)}</span></td>
                <td style="color:#64748b;">${user.address || '—'}</td>
                <td style="color:#64748b;">${AgriAidUtils.formatDate(user.createdAt)}</td>
                <td><span class="sa-badge ${user.verified ? 'green' : 'amber'}">${user.verified ? 'Verified' : 'Pending'}</span></td>
            </tr>
        `;
    }).join('');
}

// ---------------------------
// Shared
// ---------------------------
window.handleLogout = function (e) {
    if (e && typeof e.preventDefault === 'function') {
        e.preventDefault();
    }

    if (window.AgriAidAuth && typeof window.AgriAidAuth.logout === 'function') {
        window.AgriAidAuth.logout();
        return;
    }

    if (window.logout && typeof window.logout === 'function') {
        window.logout();
        return;
    }

    localStorage.removeItem('agriaid_token');
    localStorage.removeItem('agriaid_user');
    window.location.href = 'auth.html?mode=login';
};

// Polyfill: older super-admin.js references
window.loadSuperAdminDashboard = window.loadSuperAdminDashboard;
