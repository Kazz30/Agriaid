// ===========================
// Admin Portal Logic
// ===========================

let adminUsersCache = [];

async function loadAdminUsers() {
    try {
        const response = await AgriAidAPI.getUsers();
        if (response && response.success && Array.isArray(response.data)) {
            adminUsersCache = response.data;
            return adminUsersCache;
        }
    } catch (error) {
        console.error('Failed to load admin users:', error);
    }

    // Fallback to local storage if API call fails
    adminUsersCache = AgriAidAuth.getUsers();
    return adminUsersCache;
}

// Shared: Update Sidebar Badge
function updateSidebarBadge() {
    const users = adminUsersCache.length ? adminUsersCache : AgriAidAuth.getUsers();
    const pendingCount = users.filter(u => !u.verified && u.role !== 'admin').length;
    const badge = document.getElementById('pendingVerifications');
    if (badge) {
        badge.textContent = pendingCount;
        badge.style.display = pendingCount > 0 ? 'inline-block' : 'none';
    }
}

// ---------------------------
// Dashboard Page Logic
// ---------------------------
window.loadAdminDashboard = async function () {
    const currentUser = AgriAidAuth.requireAuth(['admin']);
    if (!currentUser) return;

    // Update user info
    const userNameEl = document.getElementById('userName');
    if (userNameEl) userNameEl.textContent = currentUser.name;
    const userAvatarEl = document.getElementById('userAvatar');
    if (userAvatarEl) userAvatarEl.textContent = currentUser.name.charAt(0).toUpperCase();

    const users = await loadAdminUsers();
    const listings = AgriAidUtils.getLocalData('agriaid_listings', []);
    const orders = AgriAidUtils.getLocalData('agriaid_orders', []);

    // Calculate statistics
    const pendingUsers = users.filter(u => !u.verified && u.role !== 'admin');
    const activeListings = listings.filter(l => l.available);

    // Update stats
    const totalUsersEl = document.getElementById('totalUsers');
    if (totalUsersEl) totalUsersEl.textContent = users.length;

    const activeListingsEl = document.getElementById('activeListings');
    if (activeListingsEl) activeListingsEl.textContent = activeListings.length;

    const totalTransactionsEl = document.getElementById('totalTransactions');
    if (totalTransactionsEl) totalTransactionsEl.textContent = orders.length;

    const pendingCountEl = document.getElementById('pendingCount');
    if (pendingCountEl) pendingCountEl.textContent = pendingUsers.length;

    const sidebarVerBadge = document.getElementById('pendingVerifications');
    if (sidebarVerBadge) sidebarVerBadge.textContent = pendingUsers.length;

    // Load recent tables
    renderRecentVerifications(pendingUsers);
    renderRecentListings(listings);
    renderRecentTransactions(orders);

    updateSidebarBadge();
};

function renderRecentVerifications(users) {
    const container = document.getElementById('recentVerifications');
    if (!container) return;

    if (users.length === 0) {
        container.innerHTML = '<p class="text-secondary">No pending verifications</p>';
        return;
    }

    container.innerHTML = users.slice(0, 5).map(user => `
        <div style="padding: var(--space-3) 0; border-bottom: 1px solid var(--border-color);">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div>
              <div class="font-semibold">${user.name}</div>
              <div class="text-secondary" style="font-size: var(--font-size-sm);">
                ${AgriAidUtils.capitalize(user.role)} • ${user.email}
              </div>
            </div>
            <span class="badge badge-warning">Pending</span>
          </div>
        </div>
    `).join('');
}

function renderRecentListings(listings) {
    const container = document.getElementById('recentListings');
    if (!container) return;

    if (listings.length === 0) {
        container.innerHTML = '<p class="text-secondary">No recent listings</p>';
        return;
    }

    // Get most recent listings
    const sortedListings = listings.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    container.innerHTML = sortedListings.slice(0, 5).map(listing => {
        const status = listing.status === 'flagged' ? 'flagged' : 
                       (listing.quantity <= 0 || !listing.available) ? 'sold' : 'active';
        const statusColor = status === 'flagged' ? 'badge-error' : 
                           status === 'sold' ? 'badge-secondary' : 'badge-success';
        
        return `
        <div style="padding: var(--space-3) 0; border-bottom: 1px solid var(--border-color);">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div>
              <div class="font-semibold">${listing.name}</div>
              <div class="text-secondary" style="font-size: var(--font-size-sm);">
                ${listing.farmerName} • ${AgriAidUtils.formatPrice(listing.price)}/${listing.unit} • ${listing.quantity} ${listing.unit} available
              </div>
              <div class="text-tertiary" style="font-size: var(--font-size-xs);">
                Listed: ${AgriAidUtils.formatDate(listing.createdAt || new Date().toISOString())}
              </div>
            </div>
            <span class="badge ${statusColor}">${AgriAidUtils.capitalize(status)}</span>
          </div>
        </div>
    `}).join('');
}

function renderRecentTransactions(orders) {
    const tbody = document.getElementById('recentTransactions');
    if (!tbody) return;

    if (orders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-secondary">No recent transactions</td></tr>';
        return;
    }

    const statusColors = {
        'pending': 'warning',
        'processing': 'info',
        'completed': 'success',
        'cancelled': 'secondary'
    };

    tbody.innerHTML = orders.slice(0, 10).map(order => `
        <tr>
          <td><span class="font-semibold">${order.id.substring(0, 8)}...</span></td>
          <td>${order.buyerName}</td>
          <td>${order.farmerName}</td>
          <td>${AgriAidUtils.formatPrice(order.total)}</td>
          <td><span class="badge badge-${statusColors[order.status]}">${AgriAidUtils.capitalize(order.status)}</span></td>
          <td>${AgriAidUtils.formatDate(order.createdAt)}</td>
        </tr>
    `).join('');
}

// ---------------------------
// Verification Page Logic
// ---------------------------
window.loadVerificationPage = async function () {
    const currentUser = AgriAidAuth.requireAuth(['admin']);
    if (!currentUser) return;
    const users = await loadAdminUsers();
    const tbody = document.getElementById('verificationTableBody');
    const searchInput = document.querySelector('input[type="text"]');

    // Initial Load
    renderVerificationTable(users, 'all');
    updateSidebarBadge();

    // Filter buttons logic handled by global functions exposing to window
};

window.filterVerifications = async function (role) {
    // Update UI active state
    document.querySelectorAll('.btn-group button').forEach(btn => {
        // Basic toggle implementation if we had a btn-group class, 
        // but here we just re-render
    });

    // Highlight active filter (simple implementation)
    const buttons = ['filter-all', 'filter-farmer', 'filter-buyer'];
    buttons.forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
            if (id === 'filter-' + role) {
                btn.classList.remove('btn-ghost');
                btn.classList.add('btn-primary');
            } else {
                btn.classList.add('btn-ghost');
                btn.classList.remove('btn-primary');
            }
        }
    });

    if (!adminUsersCache.length) {
        await loadAdminUsers();
    }
    const searchTerm = document.querySelector('input[type="text"]').value.toLowerCase();

    renderVerificationTable(adminUsersCache, role, searchTerm);
};

window.searchVerifications = async function (query) {
    if (!adminUsersCache.length) {
        await loadAdminUsers();
    }
    let role = 'all';
    if (document.getElementById('filter-farmer').classList.contains('btn-primary')) role = 'farmer';
    if (document.getElementById('filter-buyer').classList.contains('btn-primary')) role = 'buyer';

    renderVerificationTable(adminUsersCache, role, query.toLowerCase());
};

function renderVerificationTable(users, roleFilter = 'all', searchTerm = '') {
    const tbody = document.getElementById('verificationTableBody');
    if (!tbody) return;

    tbody.innerHTML = '';

    let validUsers = users;

    // Check if the current user is the Main Admin
    const currentUser = AgriAidAuth.getCurrentUser();
    const isMainAdmin = currentUser && currentUser.email === 'main.admin@agriaid.com';

    if (!isMainAdmin) {
        // Regular admins can't see other admins
        validUsers = users.filter(u => u.role !== 'admin');
    } else {
        // Main Admin can see everyone except themselves to avoid confusion
        validUsers = users.filter(u => u.id !== currentUser.id);
    }

    if (roleFilter !== 'all') {
        validUsers = validUsers.filter(u => u.role === roleFilter);
    }

    if (searchTerm) {
        validUsers = validUsers.filter(u =>
            u.name.toLowerCase().includes(searchTerm) ||
            u.email.toLowerCase().includes(searchTerm)
        );
    }

    // Sort: Pending first
    validUsers.sort((a, b) => {
        if (a.verified === b.verified) return 0;
        return a.verified ? 1 : -1;
    });

    if (validUsers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center p-6 text-secondary">No users found.</td></tr>';
        return;
    }

    validUsers.forEach(user => {
        const tr = document.createElement('tr');

        // Status Badge
        let statusBadge = user.verified
            ? '<span class="badge badge-success">Verified</span>'
            : '<span class="badge badge-warning">Pending</span>';

        // Actions
        let actions = '';
        if (!user.verified) {
            actions = `
        <button class="btn btn-sm btn-success" onclick="approveUser('${user.id}')" title="Approve"><i class="ri-check-line"></i></button>
        <button class="btn btn-sm btn-danger" onclick="rejectUser('${user.id}')" title="Reject"><i class="ri-close-line"></i></button>
      `;
        } else {
            actions = `<span class="text-secondary text-sm">Approved</span>`;
        }

        // Info details
        let info = '';
        if (user.role === 'farmer' && user.farmerDetails) {
            info = `${user.farmerDetails.farmName || 'N/A'}<br><span class="text-xs text-secondary">${user.farmerDetails.location || ''}</span>`;
        } else if (user.role === 'buyer' && user.buyerDetails) {
            info = `${user.buyerDetails.businessName || 'N/A'}<br><span class="text-xs text-secondary">${user.buyerDetails.businessType || ''}</span>`;
        }

        tr.innerHTML = `
      <td>
        <div class="flex flex-center gap-3" style="justify-content: flex-start;">
          <div class="sidebar-user-avatar" style="width:32px;height:32px;font-size:0.8rem;">${user.name.charAt(0)}</div>
          <div>
            <div class="font-semibold">${user.name}</div>
            <div class="text-xs text-secondary">${user.email}</div>
          </div>
        </div>
      </td>
      <td>${AgriAidUtils.capitalize(user.role)}</td>
      <td>${info}</td>
      <td>${AgriAidUtils.formatDate(user.createdAt)}</td>
      <td>${statusBadge}</td>
      <td class="flex gap-2">${actions} <button class="btn btn-sm btn-ghost" onclick="viewUserDetails('${user.id}')"><i class="ri-eye-line"></i></button></td>
    `;
        tbody.appendChild(tr);
    });
}

window.approveUser = async function (userId) {
    if (!confirm('Approve this user account?')) return;

    try {
        const response = await AgriAidAPI.verifyUser(userId);
        if (response && response.success) {
            await loadAdminUsers();
            AgriAidAuth.showAlert('success', 'User Approved', `${response.user.name} has been verified.`);
            loadVerificationPage();
            return;
        }
    } catch (error) {
        console.error('Approve user error:', error);
        AgriAidAuth.showAlert('error', 'Approval Failed', error.message || 'Unable to verify user.');
    }
};

window.rejectUser = async function (userId) {
    if (!confirm('Reject (Delete) this user registration?')) return;

    try {
        const response = await AgriAidAPI.deleteUser(userId);
        if (response && response.success) {
            await loadAdminUsers();
            AgriAidAuth.showAlert('info', 'User Rejected', 'Account request has been removed.');
            loadVerificationPage();
            return;
        }
    } catch (error) {
        console.error('Reject user error:', error);
        AgriAidAuth.showAlert('error', 'Rejection Failed', error.message || 'Unable to delete user.');
    }
};

window.viewUserDetails = function (userId) {
    const users = adminUsersCache.length ? adminUsersCache : AgriAidAuth.getUsers();
    const user = users.find(u => u.id === userId);
    if (!user) return;

    const modal = document.getElementById('detailsModal');
    const content = document.getElementById('modalContent');
    const actions = document.getElementById('modalActions');

    if (!modal || !content || !actions) return;

    // Parse farmerDetails if it's a string
    let farmerDetails = user.farmerDetails;
    if (typeof farmerDetails === 'string') {
        try {
            farmerDetails = JSON.parse(farmerDetails);
        } catch (e) {
            console.log('Could not parse farmerDetails:', e);
            farmerDetails = null;
        }
    }

    // Parse buyerDetails if it's a string
    let buyerDetails = user.buyerDetails;
    if (typeof buyerDetails === 'string') {
        try {
            buyerDetails = JSON.parse(buyerDetails);
        } catch (e) {
            console.log('Could not parse buyerDetails:', e);
            buyerDetails = null;
        }
    }

    console.log('User role:', user.role, 'Farmer Details:', farmerDetails);

    let detailsHtml = `
    <div class="grid grid-1 gap-6">
      <div>
        <h4 class="text-secondary text-sm font-bold mb-3 uppercase tracking-wide">Personal Information</h4>
        <div class="grid grid-2 gap-4">
          <p><strong>Name:</strong> ${user.name}</p>
          <p><strong>Email:</strong> ${user.email}</p>
          <p><strong>Phone:</strong> ${user.phone || 'N/A'}</p>
          <p><strong>Address:</strong> ${user.address || 'N/A'}</p>
          <p><strong>Member Since:</strong> ${AgriAidUtils.formatDate(user.createdAt)}</p>
          <p><strong>Status:</strong> <span class="${user.verified ? 'badge badge-success' : 'badge badge-warning'}">${user.verified ? 'Verified' : 'Pending'}</span></p>
        </div>
      </div>
  `;

    if (user.role === 'farmer' && farmerDetails) {
        detailsHtml += `
      <div>
        <h4 class="text-secondary text-sm font-bold mb-3 uppercase tracking-wide">Farm Details</h4>
        <div class="grid grid-2 gap-4">
          <p><strong>Farm Name:</strong> ${farmerDetails.farmName || 'N/A'}</p>
          <p><strong>Farm Size:</strong> ${farmerDetails.farmSize || 'N/A'}</p>
          <p><strong>Farm Type:</strong> ${farmerDetails.farmType || 'N/A'}</p>
          <p><strong>Farm Location:</strong> ${farmerDetails.location || 'N/A'}</p>
        </div>
      </div>
      <div>
        <h4 class="text-secondary text-sm font-bold mb-3 uppercase tracking-wide">Verification Details</h4>
        <div class="grid grid-2 gap-4">
          <p><strong>Land Certificate:</strong> ${farmerDetails.landCertificate || 'Not provided'}</p>
          <p><strong>License Number:</strong> ${farmerDetails.licenseNumber || 'Not provided'}</p>
          <p><strong>Tax ID (TIN):</strong> ${farmerDetails.taxId || 'Not provided'}</p>
          <p><strong>Certifications:</strong> ${farmerDetails.certifications || 'None'}</p>
          <p><strong>Bank Details:</strong> ${farmerDetails.bankDetails || 'Not provided'}</p>
        </div>
      </div>
    `;
    } else if (user.role === 'farmer' && !farmerDetails) {
        // Show message if farmer but no details
        detailsHtml += `
      <div class="p-4 bg-warning-light rounded-lg">
        <p class="text-warning"><strong>Note:</strong> Farm verification details have not been provided yet.</p>
      </div>
    `;
    } else if (user.role === 'buyer' && buyerDetails) {
        detailsHtml += `
      <div>
        <h4 class="text-secondary text-sm font-bold mb-3 uppercase tracking-wide">Business Details</h4>
        <div class="grid grid-2 gap-4">
          <p><strong>Business Name:</strong> ${buyerDetails.businessName || 'N/A'}</p>
          <p><strong>Business Type:</strong> ${buyerDetails.businessType || 'N/A'}</p>
          <p><strong>Delivery Address:</strong> ${buyerDetails.deliveryAddress || 'N/A'}</p>
        </div>
      </div>
    `;
    }

    detailsHtml += `</div>`; // Close grid

    content.innerHTML = detailsHtml;

    // Dynamic Actions in Modal
    if (!user.verified) {
        actions.innerHTML = `
      <button class="btn btn-success" onclick="approveUser('${user.id}'); closeModal()">Approve</button>
      <button class="btn btn-danger" onclick="rejectUser('${user.id}'); closeModal()">Reject</button>
    `;
    } else {
        actions.innerHTML = '';
    }

    modal.style.display = 'flex';
};

window.closeModal = function () {
    document.getElementById('detailsModal').style.display = 'none';
};


// ---------------------------
// Listings Page Logic
// ---------------------------

window.loadListingsPage = function () {
    const currentUser = AgriAidAuth.requireAuth(['admin']);
    if (!currentUser) return;
    const filters = {
        category: document.getElementById('categoryFilter'),
        status: document.getElementById('statusFilter'),
        search: document.getElementById('listingSearch')
    };

    // Attach listeners
    Object.values(filters).forEach(input => {
        if (!input) return;
        const evt = input.tagName === 'INPUT' ? 'keyup' : 'change';
        input.addEventListener(evt, () => {
            renderListingsTable();
        });
    });

    updateSidebarBadge();
    renderListingsTable();
};

function renderListingsTable() {
    const listings = AgriAidUtils.getLocalData('agriaid_listings', []);
    const tbody = document.getElementById('listingsTableBody');

    const catFilterEl = document.getElementById('categoryFilter');
    const statusFilterEl = document.getElementById('statusFilter');
    const searchFilterEl = document.getElementById('listingSearch');

    const catFilter = catFilterEl ? catFilterEl.value : 'all';
    const statusFilter = statusFilterEl ? statusFilterEl.value : 'all';
    const searchFilter = searchFilterEl ? searchFilterEl.value.toLowerCase() : '';

    let validListings = listings.filter(l => {
        let match = true;
        if (catFilter !== 'all' && l.category !== catFilter) match = false;
        if (statusFilter !== 'all' && getListingStatus(l) !== statusFilter) match = false;
        if (searchFilter && !l.name.toLowerCase().includes(searchFilter) && !l.farmerName.toLowerCase().includes(searchFilter)) match = false;
        return match;
    });

    if (validListings.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center p-6 text-secondary">No listings found.</td></tr>';
        return;
    }

    tbody.innerHTML = validListings.map(l => `
    <tr>
      <td><div class="font-semibold">${l.name}</div></td>
      <td><span class="badge badge-secondary">${l.category}</span></td>
      <td>${l.farmerName}</td>
      <td>${AgriAidUtils.formatPrice(l.price)}/${l.unit}</td>
      <td>${l.quantity} ${l.unit}</td>
      <td>${getListingStatusBadge(l)}</td>
      <td>
        <button class="btn btn-sm btn-ghost" title="View"><i class="ri-eye-line"></i></button>
        <button class="btn btn-sm text-error" onclick="deleteListing('${l.id}')" title="Remove"><i class="ri-delete-bin-line"></i></button>
      </td>
    </tr>
  `).join('');
}

function getListingStatus(l) {
    if (l.status === 'flagged') return 'flagged';
    if (l.quantity <= 0 || !l.available) return 'sold';
    return 'active';
}

function getListingStatusBadge(l) {
    const status = getListingStatus(l);
    if (status === 'flagged') return '<span class="badge badge-error">Flagged</span>';
    if (status === 'sold') return '<span class="badge badge-secondary">Sold Out</span>';
    return '<span class="badge badge-success">Active</span>';
}

window.deleteListing = function (id) {
    if (!confirm('Are you sure you want to remove this listing?')) return;
    const listings = AgriAidUtils.getLocalData('agriaid_listings', []);
    const newListings = listings.filter(l => l.id !== id);
    AgriAidUtils.setLocalData('agriaid_listings', newListings);
    AgriAidAuth.showAlert('success', 'Deleted', 'Listing removed.');
    renderListingsTable();
};


// ---------------------------
// Announcements Page Logic
// ---------------------------

window.loadAnnouncementsPage = function () {
    const currentUser = AgriAidAuth.requireAuth(['admin']);
    if (!currentUser) return;
    updateSidebarBadge();
    renderAnnouncements();

    // Setup form
    const form = document.getElementById('announcementForm');
    if (form) {
        form.addEventListener('submit', handleAnnouncementSubmit);
    }
};

function renderAnnouncements() {
    const announcements = AgriAidUtils.getLocalData('agriaid_announcements', []);
    const grid = document.getElementById('announcementsGrid');

    if (announcements.length === 0) {
        grid.innerHTML = '<div class="card"><div class="card-body text-center">No announcements posted yet.</div></div>';
        return;
    }

    // Sort By Date Desc
    announcements.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    grid.innerHTML = announcements.map(a => `
    <div class="card">
      <div class="card-body">
        <div class="flex flex-between mb-4">
          <div class="flex gap-2">
            <span class="badge badge-primary">${AgriAidUtils.capitalize(a.type)}</span>
            <span class="badge badge-outline">To: ${AgriAidUtils.capitalize(a.audience)}</span>
          </div>
          <div class="flex gap-2">
             <span class="text-secondary text-sm">${AgriAidUtils.formatDate(a.createdAt)}</span>
             <button class="text-error" onclick="deleteAnnouncement('${a.id}')" style="background:none;border:none;cursor:pointer;"><i class="ri-delete-bin-line"></i></button>
          </div>
        </div>
        <h3 class="card-title" style="font-size: 1.25rem;">${a.title}</h3>
        <p class="mt-2">${a.content}</p>
        <div class="text-sm text-secondary mt-4">Posted by: ${a.createdBy}</div>
      </div>
    </div>
  `).join('');
}

window.openAnnouncementModal = function () {
    document.getElementById('announcementModal').style.display = 'flex';
};

window.closeAnnouncementModal = function () {
    document.getElementById('announcementModal').style.display = 'none';
    document.getElementById('announcementForm').reset();
};

function handleAnnouncementSubmit(e) {
    e.preventDefault();

    const title = document.getElementById('announceTitle').value;
    const type = document.getElementById('announceType').value;
    const audience = document.getElementById('announceAudience').value;
    const content = document.getElementById('announceContent').value;

    const currentUser = AgriAidAuth.requireAuth(['admin']);
    if (!currentUser) return;

    const newAnnounce = {
        id: 'ann_' + Date.now(),
        title,
        type,
        audience,
        content,
        createdAt: new Date().toISOString(),
        createdBy: currentUser.name
    };

    const announcements = AgriAidUtils.getLocalData('agriaid_announcements', []);
    announcements.push(newAnnounce);
    AgriAidUtils.setLocalData('agriaid_announcements', announcements);

    AgriAidAuth.showAlert('success', 'Posted', 'Announcement published successfully.');
    closeAnnouncementModal();
    renderAnnouncements();
}

window.deleteAnnouncement = function (id) {
    if (!confirm('Delete this announcement?')) return;
    const announcements = AgriAidUtils.getLocalData('agriaid_announcements', []);
    const newAnn = announcements.filter(a => a.id !== id);
    AgriAidUtils.setLocalData('agriaid_announcements', newAnn);
    renderAnnouncements();
};

// ---------------------------
// Transactions Page Logic
// ---------------------------

window.loadTransactionsPage = function () {
    const filters = {
        status: document.getElementById('transStatusFilter'),
        search: document.getElementById('transSearch')
    };

    if (filters.status) {
        filters.status.addEventListener('change', renderTransactionsTable);
    }
    if (filters.search) {
        filters.search.addEventListener('keyup', renderTransactionsTable);
    }

    updateSidebarBadge();
    renderTransactionsTable();
};

function renderTransactionsTable() {
    const orders = AgriAidUtils.getLocalData('agriaid_orders', []);
    const tbody = document.getElementById('transactionsTableBody');

    const statusFilter = document.getElementById('transStatusFilter').value;
    const searchFilter = document.getElementById('transSearch').value.toLowerCase();

    let validOrders = orders.filter(o => {
        let match = true;
        if (statusFilter !== 'all' && o.status !== statusFilter) match = false;
        if (searchFilter && !o.id.toLowerCase().includes(searchFilter) &&
            !o.buyerName.toLowerCase().includes(searchFilter) &&
            !o.farmerName.toLowerCase().includes(searchFilter)) match = false;
        return match;
    });

    // Sort desc date
    validOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    if (validOrders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center p-6 text-secondary">No transactions found.</td></tr>';
        return;
    }

    const statusColors = {
        'pending': 'warning',
        'processing': 'info',
        'completed': 'success',
        'cancelled': 'error'
    };

    tbody.innerHTML = validOrders.map(o => `
    <tr>
      <td><span class="font-semibold">${o.id}</span></td>
      <td>${o.buyerName}</td>
      <td>${o.farmerName}</td>
      <td>${AgriAidUtils.formatPrice(o.total)}</td>
      <td><span class="badge badge-${statusColors[o.status] || 'secondary'}">${AgriAidUtils.capitalize(o.status)}</span></td>
      <td>${AgriAidUtils.formatDate(o.createdAt)}</td>
      <td>
        <button class="btn btn-sm btn-ghost" title="View Details"><i class="ri-eye-line"></i></button>
      </td>
    </tr>
  `).join('');
}


// ---------------------------
// Reports Page Logic
// ---------------------------

window.loadReportsPage = async function () {
    updateSidebarBadge();
    renderCharts();
    await renderTopFarmers();
};

function renderCharts() {
    const orders = AgriAidUtils.getLocalData('agriaid_orders', []);
    const listings = AgriAidUtils.getLocalData('agriaid_listings', []);

    // Sales Chart Data (Mocking monthly)
    const salesCtx = document.getElementById('salesChart');
    if (salesCtx && orders.length > 0) {
        // Basic aggregation
        const completedOrders = orders.filter(o => o.status === 'completed');
        const totalSales = completedOrders.reduce((acc, curr) => acc + curr.total, 0);

        // In a real app we'd group by date, here just dummy verification
        new Chart(salesCtx, {
            type: 'line',
            data: {
                labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
                datasets: [{
                    label: 'Sales (₱)',
                    data: [totalSales * 0.1, totalSales * 0.2, totalSales * 0.3, totalSales * 0.4], // Mock distribution
                    borderColor: '#2d7a3e',
                    backgroundColor: 'rgba(45, 122, 62, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });
    }

    // Categories Chart
    const catCtx = document.getElementById('categoryChart');
    if (catCtx && listings.length > 0) {
        const categories = {};
        listings.forEach(l => {
            categories[l.category] = (categories[l.category] || 0) + 1;
        });

        new Chart(catCtx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(categories).map(c => AgriAidUtils.capitalize(c)),
                datasets: [{
                    data: Object.values(categories),
                    backgroundColor: ['#2d7a3e', '#f59e0b', '#10b981', '#3b82f6']
                }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });
    }
}

async function renderTopFarmers() {
    const orders = AgriAidUtils.getLocalData('agriaid_orders', []);
    
    // Try to fetch users from backend API first
    let users = [];
    let farmers = [];
    
    try {
        const response = await AgriAidAPI.getUsers();
        if (response && response.success && Array.isArray(response.data)) {
            users = response.data;
            console.log('Users from API:', users);
        } else {
            // Fallback to localStorage if API response is invalid
            users = AgriAidAuth.getUsers();
            console.log('Users from localStorage (API failed):', users);
        }
    } catch (error) {
        console.error('Failed to fetch users from API:', error);
        // Fallback to localStorage
        users = AgriAidAuth.getUsers();
        console.log('Users from localStorage (API error):', users);
    }
    
    // Include users with farmer role or users with farmerDetails (in case role wasn't set)
    farmers = users.filter(u => u.role === 'farmer' || (u.farmerDetails && typeof u.farmerDetails === 'object'));

    console.log('All users:', users);
    console.log('Total users found:', users.length);
    console.log('Farmers found:', farmers);
    console.log('Total farmers found:', farmers.length);
    console.log('Total orders:', orders.length);

    const farmerStats = farmers.map(f => {
        const farmerOrders = orders.filter(o => o.farmerId === f.id && o.status === 'completed');
        const totalSales = farmerOrders.reduce((sum, o) => sum + o.total, 0);
        const location = f.farmerDetails ? f.farmerDetails.location : (f.profile ? f.profile.address : (f.address || 'N/A'));
        return {
            id: f.id,
            name: f.name,
            location: location || 'N/A',
            sales: totalSales,
            completed: farmerOrders.length,
            rating: (Math.random() * 2 + 3).toFixed(1) // Mock rating
        };
    });

    farmerStats.sort((a, b) => b.sales - a.sales);

    console.log('Farmer stats:', farmerStats);

    const tbody = document.getElementById('topFarmersTable');
    if (tbody) {
        if (farmerStats.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center text-secondary">No farmers found</td></tr>';
        } else {
            tbody.innerHTML = farmerStats.map(f => `
        <tr>
          <td class="font-semibold">${f.name}</td>
          <td>${f.location}</td>
          <td>${AgriAidUtils.formatPrice(f.sales)}</td>
          <td>${f.completed}</td>
          <td><i class="ri-star-fill text-warning"></i> ${f.rating}</td>
        </tr>
      `).join('');
        }
    }
}
// ---------------------------
// Complaints Page Logic
// ---------------------------

window.loadComplaintsPage = function () {
    const currentUser = AgriAidAuth.requireAuth(['admin']);
    if (!currentUser) return;
    updateSidebarBadge();
    renderComplaintsTable();
};

function renderComplaintsTable() {
    const complaints = AgriAidUtils.getLocalData('agriaid_complaints', []);
    // Sort by newest
    complaints.sort((a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date));

    const tbody = document.getElementById('complaintsTableBody');
    if (!tbody) {
        // If table doesn't exist, try to inject it if on the right page
        const container = document.querySelector('.main-content .card-body');
        if (container && window.location.pathname.includes('admin-complaints.html')) {
            container.innerHTML = `
                <div class="table-container">
                    <table class="table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Subject</th>
                                <th>From (Buyer)</th>
                                <th>To (Farmer)</th>
                                <th>Date</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody id="complaintsTableBody"></tbody>
                    </table>
                </div>
            `;
            renderComplaintsTable();
        }
        return;
    }

    if (complaints.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center p-8 text-secondary">No complaints found.</td></tr>';
        return;
    }

    tbody.innerHTML = complaints.map(c => `
        <tr>
            <td><span class="font-semibold text-xs">${c.id.length > 10 ? c.id.substring(0, 8) + '...' : c.id}</span></td>
            <td>${c.subject || c.type}</td>
            <td>${c.buyerName || c.from || 'Unknown'}</td>
            <td>${c.farmerName || c.to || 'Unknown'}</td>
            <td>${AgriAidUtils.formatDate(c.createdAt || c.date)}</td>
            <td><span class="badge badge-${c.status === 'pending' ? 'warning' : 'success'}">${AgriAidUtils.capitalize(c.status)}</span></td>
            <td>
                <button class="btn btn-sm btn-ghost" onclick="viewComplaint('${c.id}')"><i class="ri-eye-line"></i> View</button>
            </td>
        </tr>
    `).join('');
}

window.viewComplaint = function (id) {
    const complaints = AgriAidUtils.getLocalData('agriaid_complaints', []);
    const complaint = complaints.find(c => c.id === id);
    if (!complaint) return;

    let modal = document.getElementById('adminComplaintModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'adminComplaintModal';
        modal.className = 'modal-backdrop';
        modal.style.display = 'none';
        modal.innerHTML = `
            <div class="modal animate-scale-in" style="max-width: 500px;">
                <div class="modal-header">
                    <h3 class="font-bold text-lg">Complaint Details</h3>
                    <button class="btn-icon" onclick="document.getElementById('adminComplaintModal').style.display='none'"><i class="ri-close-line"></i></button>
                </div>
                <div class="modal-body" id="adminComplaintModalBody">
                    <!-- Dynamic content -->
                </div>
                <div class="modal-footer" id="adminComplaintModalFooter">
                    <!-- Dynamic buttons -->
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    const body = document.getElementById('adminComplaintModalBody');
    const footer = document.getElementById('adminComplaintModalFooter');

    body.innerHTML = `
        <div class="mb-4">
            <div class="flex flex-between mb-2">
                <span class="badge badge-${complaint.status === 'pending' ? 'warning' : 'success'}">${AgriAidUtils.capitalize(complaint.status)}</span>
                <span class="text-xs text-secondary">${AgriAidUtils.formatDateTime(complaint.createdAt || complaint.date)}</span>
            </div>
            <h4 class="font-bold text-lg mb-1">${complaint.subject || complaint.type}</h4>
            <p class="text-secondary text-sm mb-4">Order ID: <span class="font-mono bg-gray-100 px-1 rounded">${complaint.orderId || 'N/A'}</span></p>
            
            <div class="grid grid-cols-2 gap-4 mb-4 text-sm">
                <div>
                    <label class="text-xs text-tertiary uppercase font-bold">From Buyer</label>
                    <div class="font-semibold">${complaint.buyerName || complaint.from}</div>
                </div>
                <div>
                    <label class="text-xs text-tertiary uppercase font-bold">Against Farmer</label>
                    <div class="font-semibold">${complaint.farmerName || complaint.to}</div>
                </div>
            </div>

            <div class="bg-gray-50 p-3 rounded border">
                <label class="text-xs text-tertiary uppercase font-bold mb-1 block">Description</label>
                <p class="text-sm text-secondary">${complaint.description || 'No description provided.'}</p>
            </div>
        </div>
    `;

    footer.innerHTML = `
        <button class="btn btn-ghost" onclick="document.getElementById('adminComplaintModal').style.display='none'">Close</button>
        ${complaint.status === 'pending' ?
            `<button class="btn btn-success" onclick="resolveComplaint('${complaint.id}')">Mark as Resolved</button>` :
            ''}
    `;

    modal.style.display = 'flex';
};

window.resolveComplaint = function (id) {
    const complaints = AgriAidUtils.getLocalData('agriaid_complaints', []);
    const index = complaints.findIndex(c => c.id === id);
    if (index !== -1) {
        complaints[index].status = 'resolved';
        AgriAidUtils.setLocalData('agriaid_complaints', complaints);
        document.getElementById('adminComplaintModal').style.display = 'none';
        AgriAidAuth.showAlert('success', 'Resolved', 'Complaint marked as resolved.');
        renderComplaintsTable();
        updateSidebarBadge();
    }
};

// Global Logout Handler for convenience
window.handleLogout = function (e) {
    if (e) e.preventDefault();
    if (confirm('Are you sure you want to logout?')) {
        AgriAidAuth.logout();
    }
};
