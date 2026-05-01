// ===========================
// Farmer Portal Logic
// ===========================

// ---------------------------
// Dashboard Logic
// ---------------------------
function getById(id) {
    if (window.AgriAidUtils && typeof AgriAidUtils.getById === 'function') return AgriAidUtils.getById(id);
    return document.getElementById(id);
}

function safeSetText(id, text) {
    if (window.AgriAidUtils && typeof AgriAidUtils.safeSetText === 'function') return AgriAidUtils.safeSetText(id, text);
    const el = getById(id);
    if (el) el.textContent = text;
}

function normalizeListingImages(images) {
    if (Array.isArray(images)) {
        return images.filter(Boolean);
    }
    if (typeof images === 'string') {
        try {
            const parsed = JSON.parse(images);
            return Array.isArray(parsed) ? parsed.filter(Boolean) : [parsed].filter(Boolean);
        } catch (_) {
            return images.trim() ? [images.trim()] : [];
        }
    }
    return [];
}

function updateFarmerOrderBadge() {
    const currentUser = AgriAidAuth.getCurrentUser();
    if (!currentUser) return;

    const orders = AgriAidUtils.getLocalData('agriaid_orders', []);
    const myOrders = orders.filter(o => o.farmerId === currentUser.id);
    const pending = myOrders.filter(o => o.status === 'pending').length;

    const pendingBadge = getById('pendingOrders');
    if (pendingBadge) {
        pendingBadge.textContent = pending;
        pendingBadge.style.display = pending > 0 ? 'inline-block' : 'none';
    }
}

window.loadFarmerDashboard = async function () {
    const currentUser = AgriAidAuth.requireAuth(['farmer']);
    if (!currentUser) return;
    
    try {
        const listingsResp = await AgriAidAPI.getListings({ farmer: currentUser.id });
        const myListings = listingsResp.listings || [];
        
        // Load announcements, orders, and reviews from localStorage
        const announcements = AgriAidUtils.getLocalData('agriaid_announcements', []);
        const orders = AgriAidUtils.getLocalData('agriaid_orders', []);
        const reviews = AgriAidUtils.getLocalData('agriaid_reviews', []);
        
        const myOrders = orders.filter(o => o.farmerId === currentUser.id);
        const myReviews = reviews.filter(r => r.farmerId === currentUser.id);

    // Update verification badge
    const statusBadge = document.getElementById('verificationStatusBadge');
    if (statusBadge) {
        if (currentUser.verified) {
            statusBadge.innerHTML = '<span class="badge badge-success">Verified Farmer</span>';
        } else {
            statusBadge.innerHTML = '<span class="badge badge-warning">Verification Pending</span>';
        }
    }

    // Update Stats
    const activeEl = getById('activeListingsCount');
    if (activeEl) activeEl.textContent = myListings.filter(l => l.status === 'active' && l.available).length;

    const pending = myOrders.filter(o => o.status === 'pending').length;
    const pendingCountEl = getById('pendingOrdersCount');
    if (pendingCountEl) pendingCountEl.textContent = pending;

    // Update sidebar badge
    const pendingBadge = getById('pendingOrders');
    if (pendingBadge) {
        pendingBadge.textContent = pending;
        pendingBadge.style.display = pending > 0 ? 'inline-block' : 'none';
    }

    // Make sure order notification is always synced after data updates
    updateFarmerOrderBadge();

    // Monthly Sales
    const completedOrders = myOrders.filter(o => o.status === 'completed');
    const sales = completedOrders.reduce((sum, o) => sum + o.total, 0); // Simplified calculation
    const monthlySalesEl = getById('monthlySales');
    if (monthlySalesEl) monthlySalesEl.textContent = AgriAidUtils.formatPrice(sales);

    // Rating logic
    const avgRating = myReviews.length > 0
        ? (myReviews.reduce((sum, r) => sum + r.rating, 0) / myReviews.length).toFixed(1)
        : "4.8";

    const avgRatingEl = getById('averageRating');
    if (avgRatingEl) avgRatingEl.textContent = avgRating;

    // Load Feeds
    renderRecentOrders(myOrders);
    renderAnnouncementsFeed(announcements, currentUser.role);
    if (typeof window.renderReviewsFeed === 'function') window.renderReviewsFeed(myReviews);
  } catch (error) {
    console.error('Error loading farmer dashboard:', error);
  }
};

window.renderReviewsFeed = function (reviews) {
    const feed = getById('reviewsFeed');
    if (!feed) return;

    console.log('Rendering reviews feed with reviews:', reviews);

    if (!reviews || reviews.length === 0) {
        feed.innerHTML = '<p class="text-secondary p-4 text-center">No reviews yet.</p>';
        return;
    }

    // Sort reviews by newest first
    const sortedReviews = [...reviews].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    feed.innerHTML = sortedReviews.slice(0, 5).map(r => `
        <div class="mb-4 pb-4 border-b last:border-0">
            <div class="flex flex-between mb-1">
                <div class="font-semibold text-sm">${r.buyerName || 'Anonymous'}</div>
                <div class="text-warning text-xs flex gap-0.5">${(() => {
            const rn = Math.round(Number(r.rating) || 0);
            let stars = '';
            for (let i = 0; i < 5; i++) stars += i < rn ? '<i class="ri-star-fill"></i>' : '<i class="ri-star-line"></i>';
            return stars;
        })()}</div>
            </div>
            <p class="text-sm text-secondary">${r.comment || 'No comment provided.'}</p>
            <div class="text-xs text-tertiary mt-1">${AgriAidUtils.formatDate(r.createdAt)}</div>
        </div>
    `).join('');
};

// renderAnnouncementsFeed is implemented in a single place to avoid duplication and maintain consistent behavior.
// This placeholder ensures that if old code references it early, it still works.
function renderAnnouncementsFeed(announcements, role) {
    const feed = getById('announcementList');
    if (!feed) return;

    const targetRole = (role || 'farmer').toLowerCase();
    const relevant = announcements
        .filter(a => a.audience === 'all' || a.audience === `${targetRole}s`)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    if (relevant.length === 0) {
        feed.innerHTML = '<div class="text-secondary text-sm text-center py-4">No announcements</div>';
        return;
    }

    feed.innerHTML = relevant.map(a => `
        <div class="p-3 bg-surface-hover rounded-lg mb-2 last:mb-0 border-l-4 border-${getAnnouncementColor(a.type)}">
            <div class="flex flex-between mb-1">
                <span class="badge badge-sm badge-${getAnnouncementColor(a.type)}">${AgriAidUtils.capitalize(a.type)}</span>
                <span class="text-[10px] text-tertiary">${AgriAidUtils.formatDate(a.createdAt)}</span>
            </div>
            <h4 class="font-bold text-sm mb-1">${a.title}</h4>
            <p class="text-xs text-secondary line-clamp-2">${a.content}</p>
        </div>
    `).join('');
}

function getAnnouncementColor(type) {
    if (type === 'weather') return 'warning';
    if (type === 'programs') return 'success';
    if (type === 'prices') return 'info';
    return 'primary';
}

function renderRecentOrders(orders) {
    const feed = getById('recentOrdersFeed');
    if (!feed) return;
    const pendingOrders = orders.filter(o => o.status === 'pending');

    if (pendingOrders.length === 0) {
        feed.innerHTML = `
            <div class="flex flex-col items-center justify-center p-12 text-center">
                <div class="w-16 h-16 bg-surface-hover rounded-full flex flex-center text-3xl mb-4 text-tertiary"><i class="ri-file-list-3-line"></i></div>
                <p class="text-secondary font-medium">No pending orders</p>
                <p class="text-[10px] opacity-60">Success! You are all caught up.</p>
            </div>
        `;
        return;
    }

    feed.innerHTML = pendingOrders.slice(0, 5).map(o => `
        <div class="flex items-center justify-between p-5 border-b last:border-0 hover:bg-surface-hover transition-colors">
            <div class="flex items-center gap-4">
                <div class="w-10 h-10 rounded-xl bg-primary-light flex flex-center text-lg shadow-sm text-primary"><i class="ri-shopping-cart-2-line"></i></div>
                <div>
                    <div class="font-bold text-sm">Order #${o.id.substring(o.id.length - 6).toUpperCase()}</div>
                    <div class="text-xs text-secondary mt-0.5">${o.buyerName} • ${o.items.length} items</div>
                    <div class="text-[11px] font-bold text-primary mt-1">${AgriAidUtils.formatPrice(o.total)}</div>
                </div>
            </div>
            <div>
                 <a href="farmer-orders.html" class="btn btn-sm btn-primary px-4 rounded-full shadow-sm">Process</a>
            </div>
        </div>
    `).join('');
}

// Duplicate renderAnnouncementsFeed removed. Using first implementation above for consistent behavior.


// ---------------------------
// Profile Logic
// ---------------------------
window.loadFarmerProfile = async function () {
    // Attempt to fetch fresh user data from backend first
    let currentUser = null;
    try {
        const resp = await AgriAidAPI.getCurrentUser();
        currentUser = resp?.user || null;
        if (currentUser) AgriAidAuth.setCurrentUser(currentUser);
    } catch (err) {
        // ignore fetch error and fallback to cached user
        console.warn('Could not fetch fresh user profile:', err);
    }

    // Ensure we have an authenticated farmer user; fall back to auth helper
    if (!currentUser) {
        currentUser = AgriAidAuth.requireAuth(['farmer']);
        if (!currentUser) return;
    }

    // Set Values
    const userAvatar = getById('userAvatar');
    if (userAvatar) userAvatar.textContent = currentUser.name.charAt(0);
    const userNameEl = getById('userName');
    if (userNameEl) userNameEl.textContent = currentUser.name;

    const profName = getById('profName'); if (profName) profName.value = currentUser.name;
    const profEmail = getById('profEmail'); if (profEmail) profEmail.value = currentUser.email;
    const profPhone = getById('profPhone'); if (profPhone) profPhone.value = currentUser.profile?.phone || currentUser.phone || '';
    const profAddress = getById('profAddress'); if (profAddress) profAddress.value = currentUser.profile?.address || currentUser.address || '';
    
    // Setup password field visibility
    const profPasswordEl = getById('profPassword');
    const profConfirmPasswordGroup = getById('profConfirmPasswordGroup');
    if (profPasswordEl && profConfirmPasswordGroup) {
        profPasswordEl.addEventListener('input', function() {
            profConfirmPasswordGroup.style.display = this.value.trim() ? 'block' : 'none';
        });
    }

    if (currentUser.farmerDetails) {
        const farmName = getById('farmName'); if (farmName) farmName.value = currentUser.farmerDetails.farmName || '';
        const farmSize = getById('farmSize'); if (farmSize) farmSize.value = currentUser.farmerDetails.farmSize || '';
        const farmType = getById('farmType'); if (farmType) farmType.value = currentUser.farmerDetails.farmType || 'Mixed Farming';
        const farmLocation = getById('farmLocation'); if (farmLocation) farmLocation.value = currentUser.farmerDetails.location || '';
        
        // Load verification details
        const landCertificate = getById('landCertificate'); if (landCertificate) landCertificate.value = currentUser.farmerDetails.landCertificate || '';
        const licenseNumber = getById('licenseNumber'); if (licenseNumber) licenseNumber.value = currentUser.farmerDetails.licenseNumber || '';
        const taxId = getById('taxId'); if (taxId) taxId.value = currentUser.farmerDetails.taxId || '';
        const certifications = getById('certifications'); if (certifications) certifications.value = currentUser.farmerDetails.certifications || '';
        const bankDetails = getById('bankDetails'); if (bankDetails) bankDetails.value = currentUser.farmerDetails.bankDetails || '';
    }

    // Handlers needed for forms
    const profForm = getById('profileForm'); // This is distinct from farmForm
    const farmForm = getById('farmForm');
    const verificationForm = getById('verificationForm');

    // In this simple version, saving either form updates localStorage
    if (farmForm) {
        farmForm.addEventListener('submit', (e) => {
            e.preventDefault();
            updateFarmerProfile();
        });
    }
    if (profForm) {
        profForm.addEventListener('submit', (e) => {
            e.preventDefault();
            updateFarmerProfile();
        });
    }
    if (verificationForm) {
        verificationForm.addEventListener('submit', (e) => {
            e.preventDefault();
            updateFarmerProfile();
        });
    }
    // Initialize editable state based on saved flag
    if (typeof setProfileEditable === 'function') {
        const locked = !!currentUser.profileLocked;
        setProfileEditable(!locked);
    }
};

// Toggle profile editability. When saving, profileLocked will be set to true.
function setProfileEditable(isEditable) {
    const profForm = getById('profileForm');
    const farmForm = getById('farmForm');
    const formFields = [];
    if (profForm) formFields.push(...Array.from(profForm.querySelectorAll('input,select,textarea')));
    if (farmForm) formFields.push(...Array.from(farmForm.querySelectorAll('input,select,textarea')));

    formFields.forEach(f => {
        try {
            f.disabled = !isEditable;
            if (!isEditable) f.classList && f.classList.add('readonly');
            else f.classList && f.classList.remove('readonly');
        } catch (e) { /* ignore */ }
    });

    // Manage submit button visibility
    if (profForm) {
        const submitBtn = profForm.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.style.display = isEditable ? '' : 'none';

        // Edit button
        let editBtn = document.getElementById('editProfileBtn');
        if (!editBtn) {
            editBtn = document.createElement('button');
            editBtn.id = 'editProfileBtn';
            editBtn.type = 'button';
            editBtn.className = 'btn btn-outline';
            editBtn.style.marginLeft = '0.5rem';
            editBtn.setAttribute('aria-label', 'Edit Profile');
            editBtn.textContent = 'Edit Profile';
            editBtn.addEventListener('click', () => {
                const currentUser = AgriAidAuth.getCurrentUser();
                if (currentUser) {
                    currentUser.profileLocked = false;
                    const users = AgriAidAuth.getUsers();
                    const idx = users.findIndex(u => u.id === currentUser.id);
                    if (idx !== -1) { users[idx] = currentUser; AgriAidAuth.saveUsers(users); AgriAidAuth.setCurrentUser(currentUser); }
                }
                setProfileEditable(true);
            });
            // Prefer to place edit button next to submit; fallback to form container
            if (submitBtn && submitBtn.parentNode) {
                submitBtn.parentNode.appendChild(editBtn);
            } else if (profForm && profForm.parentNode) {
                profForm.parentNode.insertBefore(editBtn, profForm.nextSibling);
            } else if (profForm) {
                profForm.appendChild(editBtn);
            }
        }
        editBtn.style.display = isEditable ? 'none' : '';
    }

    // Optionally disable farm form submit as well
    if (farmForm) {
        const farmSubmit = farmForm.querySelector('button[type="submit"]');
        if (farmSubmit) farmSubmit.style.display = isEditable ? '' : 'none';
    }
}

async function updateFarmerProfile() {
    const currentUser = AgriAidAuth.requireAuth(['farmer']);
    if (!currentUser) return;
    const users = AgriAidAuth.getUsers();
    const profForm = getById('profileForm');
    const submitBtn = profForm && profForm.querySelector ? profForm.querySelector('button[type="submit"]') : null;

    const profNameEl = getById('profName');
    const profEmailEl = getById('profEmail');
    const profPhoneEl = getById('profPhone');
    const profAddressEl = getById('profAddress');

    const farmNameEl = getById('farmName');
    const farmSizeEl = getById('farmSize');
    const farmTypeEl = getById('farmType');
    const farmLocationEl = getById('farmLocation');

    const name = profNameEl ? profNameEl.value.trim() : currentUser.name;
    const email = profEmailEl ? profEmailEl.value.trim() : currentUser.email;
    const phone = profPhoneEl ? profPhoneEl.value.trim() : (currentUser.profile && currentUser.profile.phone) || '';
    const address = profAddressEl ? profAddressEl.value.trim() : (currentUser.profile && currentUser.profile.address) || '';
    const password = profPasswordEl ? profPasswordEl.value.trim() : '';
    const confirmPassword = profConfirmPasswordEl ? profConfirmPasswordEl.value.trim() : '';

    // Basic validation
    if (!AgriAidUtils.validateRequired(name)) {
        AgriAidAuth.showAlert('error', 'Validation Error', 'Please enter your name.');
        return;
    }
    if (!AgriAidUtils.validateEmail(email)) {
        AgriAidAuth.showAlert('error', 'Validation Error', 'Please enter a valid email address.');
        return;
    }
    if (phone && !AgriAidUtils.validatePhone(phone)) {
        AgriAidAuth.showAlert('error', 'Validation Error', 'Please enter a valid phone number.');
        return;
    }

    // (No password handling in profile update)

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.dataset.origText = submitBtn.textContent;
        submitBtn.textContent = 'Saving...';
    }

    AgriAidUtils.showLoading && AgriAidUtils.showLoading('Saving profile...');

    try {
        // Update local object safely
        currentUser.name = name;
        currentUser.email = email;
        currentUser.profile = currentUser.profile || {};
        currentUser.profile.phone = phone;
        currentUser.profile.address = address;

        currentUser.farmerDetails = currentUser.farmerDetails || {};
        if (farmNameEl) currentUser.farmerDetails.farmName = farmNameEl.value.trim();
        if (farmSizeEl) currentUser.farmerDetails.farmSize = farmSizeEl.value.trim();
        if (farmTypeEl) currentUser.farmerDetails.farmType = farmTypeEl.value.trim();
        if (farmLocationEl) currentUser.farmerDetails.location = farmLocationEl.value.trim();
        
        // Add verification details
        const landCertificateEl = getById('landCertificate');
        const licenseNumberEl = getById('licenseNumber');
        const taxIdEl = getById('taxId');
        const certificationsEl = getById('certifications');
        const bankDetailsEl = getById('bankDetails');
        
        if (landCertificateEl) currentUser.farmerDetails.landCertificate = landCertificateEl.value.trim();
        if (licenseNumberEl) currentUser.farmerDetails.licenseNumber = licenseNumberEl.value.trim();
        if (taxIdEl) currentUser.farmerDetails.taxId = taxIdEl.value.trim();
        if (certificationsEl) currentUser.farmerDetails.certifications = certificationsEl.value.trim();
        if (bankDetailsEl) currentUser.farmerDetails.bankDetails = bankDetailsEl.value.trim();

        const payload = {
            name,
            phone,
            address,
            farmerDetails: currentUser.farmerDetails,
            buyerDetails: currentUser.buyerDetails || null
        };

        const response = await AgriAidAPI.updateProfile(payload);
        if (response && response.success && response.user) {
            const updatedUser = response.user;
            updatedUser.profile = {
                phone: updatedUser.phone || phone,
                address: updatedUser.address || address
            };
            updatedUser.farmerDetails = updatedUser.farmerDetails || currentUser.farmerDetails;

            AgriAidAuth.setCurrentUser(updatedUser);
            
            // Handle password change separately if provided
            if (password) {
                try {
                    const token = AgriAidAPI.getToken();
                    const passwordResponse = await fetch('/api/auth/set-password', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`
                        },
                        body: JSON.stringify({ password })
                    });
                    
                    const passwordData = await passwordResponse.json();
                    
                    if (!passwordResponse.ok) {
                        throw new Error(passwordData.error || 'Failed to update password');
                    }
                    
                    // Clear password fields
                    if (profPasswordEl) profPasswordEl.value = '';
                    if (profConfirmPasswordEl) profConfirmPasswordEl.value = '';
                    const confirmGroup = getById('profConfirmPasswordGroup');
                    if (confirmGroup) confirmGroup.style.display = 'none';
                    
                    AgriAidAuth.showAlert('success', 'Profile Updated', 'Your changes and password have been saved.');
                } catch (passwordError) {
                    console.error('Password update error:', passwordError);
                    // Profile was updated but password failed
                    AgriAidAuth.showAlert('warning', 'Partial Update', 'Profile updated but password change failed: ' + passwordError.message);
                }
            } else {
                AgriAidAuth.showAlert('success', 'Profile Updated', 'Your changes have been saved.');
            }
            if (typeof setProfileEditable === 'function') setProfileEditable(false);
        } else {
            throw new Error(response.message || 'Unable to save profile');
        }

        // Update UI elements
        const userNameEl = getById('userName'); if (userNameEl) userNameEl.textContent = currentUser.name;
        const userAvatar = getById('userAvatar'); if (userAvatar) userAvatar.textContent = currentUser.name.charAt(0);

    } catch (err) {
        console.error(err);
        AgriAidAuth.showAlert('error', 'Save Error', 'An error occurred while saving your profile.');
    } finally {
        AgriAidUtils.hideLoading && AgriAidUtils.hideLoading();
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = submitBtn.dataset.origText || 'Save';
        }
    }
}


// ---------------------------
// Listings Logic
// ---------------------------
window.loadFarmerListings = async function () {
    const currentUser = AgriAidAuth.requireAuth(['farmer']);
    if (!currentUser) return;

    // Load from localStorage
    const allListings = AgriAidUtils.getLocalData('agriaid_listings', []);
    const myListings = allListings.filter(l => l.farmerId === currentUser.id);

    const tbody = getById('farmerListingsTable');
    if (!tbody) return;

    if (myListings.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="flex flex-col items-center justify-center py-20 text-center">
                        <div class="w-24 h-24 bg-surface-hover rounded-full flex flex-center text-5xl mb-6 grayscale opacity-50"><i class="ri-archive-line"></i></div>
                        <h3 class="text-xl font-bold text-secondary mb-2">No listings found</h3>
                        <p class="text-sm text-tertiary mb-8 max-w-xs">You haven't posted any products yet. Start selling to reach more buyers!</p>
                        <a href="farmer-add-listing.html" class="btn btn-primary px-8 shadow-lg">Post Your First Listing</a>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = myListings.map(l => {
        const imageList = normalizeListingImages(l.images);
        const hasImage = imageList.length > 0;
        const thumbnailHtml = hasImage
            ? `<div class="w-14 h-14 rounded-xl overflow-hidden shadow-sm border border-divider-color">
                 <img src="${imageList[0]}" onerror="this.onerror=null;this.src='logo.png'" class="w-full h-full object-cover">
               </div>`
            : `<div class="w-14 h-14 bg-surface-hover flex flex-center rounded-xl text-2xl border border-dashed border-divider-color text-tertiary"><i class="ri-plant-line"></i></div>`;

        return `
            <tr class="hover:bg-surface-hover/50 transition-colors">
                <td class="py-4">
                    <div class="flex items-center gap-4">
                        ${thumbnailHtml}
                        <div>
                            <div class="font-bold text-sm text-primary-dark">${l.name}</div>
                            <div class="text-[10px] uppercase tracking-wider text-tertiary font-bold mt-0.5">${AgriAidUtils.capitalize(l.category)}</div>
                        </div>
                    </div>
                </td>
                <td class="py-4">
                    <div class="font-bold text-sm">${AgriAidUtils.formatPrice(l.price)}</div>
                    <div class="text-[10px] text-tertiary font-medium">per ${l.unit}</div>
                </td>
                <td class="py-4">
                    <div class="flex items-center gap-2">
                        <span class="font-semibold text-sm">${l.quantity}</span>
                        <span class="text-[10px] text-tertiary lowercase">${l.unit}</span>
                    </div>
                    <div class="w-24 h-1.5 bg-surface-hover rounded-full mt-2 overflow-hidden">
                        <div class="h-full bg-primary rounded-full" style="width: ${Math.min(100, (l.quantity / 100) * 100)}%"></div>
                    </div>
                </td>
                <td class="py-4">
                    ${l.status === 'active'
                ? '<span class="badge badge-success shadow-sm" style="font-size: 10px; padding: 0.2rem 0.6rem;">Active</span>'
                : '<span class="badge badge-secondary shadow-sm" style="font-size: 10px; padding: 0.2rem 0.6rem;">Inactive</span>'}
                </td>
                <td class="py-4">
                    <div class="flex items-center gap-2">
                        <a href="farmer-edit-listing.html?id=${l.id}" class="btn btn-xs btn-outline hover:bg-primary hover:text-white transition-all rounded-lg px-3">
                           <span><i class="ri-pencil-line"></i></span> Edit
                        </a>
                        <button class="btn btn-xs btn-ghost text-error hover:bg-error/10 rounded-lg p-2" onclick="deleteFarmerListing('${l.id}')" title="Delete Listing">
                            <i class="ri-delete-bin-line"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
};

window.initAddListingPage = function () {
    const currentUser = AgriAidAuth.requireAuth(['farmer']);
    if (!currentUser) return;

    const addForm = getById('addListingForm');
    if (addForm) {
        addForm.addEventListener('submit', handleAddListing);
    }

    // Set farmer name in sidebar if elements exist
    const welcomeEl = AgriAidUtils.getById('welcomeName'); if (welcomeEl) welcomeEl.textContent = currentUser.name;
    const userNameEl = AgriAidUtils.getById('userName'); if (userNameEl) userNameEl.textContent = currentUser.name;
    const avatarEl = AgriAidUtils.getById('userAvatar'); if (avatarEl) avatarEl.textContent = currentUser.name.charAt(0);
};

window.initEditListingPage = async function () {
    const currentUser = AgriAidAuth.requireAuth(['farmer']);
    if (!currentUser) return;

    const urlParams = new URLSearchParams(window.location.search);
    const listingId = urlParams.get('id');

    if (!listingId) {
        window.location.href = 'farmer-listings.html';
        return;
    }

    let listing;
    try {
        const response = await AgriAidAPI.getListing(listingId);
        if (!response.success || response.id !== listingId) {
            throw new Error('Listing not found');
        }
        listing = response;
    } catch (error) {
        console.error('Error fetching listing:', error);
        AgriAidAuth.showAlert('error', 'Not Found', 'Listing not found or access denied.');
        window.location.href = 'farmer-listings.html';
        return;
    }

    if (listing.farmerId !== currentUser.id) {
        AgriAidAuth.showAlert('error', 'Access Denied', 'You are not authorized to edit this listing.');
        window.location.href = 'farmer-listings.html';
        return;
    }

    // Fill form
    AgriAidUtils.safeSetValue('prodName', listing.name);
    AgriAidUtils.safeSetValue('prodCategory', listing.category);
    AgriAidUtils.safeSetValue('prodDesc', listing.description);
    AgriAidUtils.safeSetValue('prodPrice', listing.price);
    AgriAidUtils.safeSetValue('prodUnit', listing.unit);
    AgriAidUtils.safeSetValue('prodQty', listing.quantity);

    const imgContainer = getById('currentImageContainer');
    const imageList = normalizeListingImages(listing.images);
    if (imgContainer && imageList.length > 0) {
        imgContainer.innerHTML = `<img src="${imageList[0]}" onerror="this.onerror=null;this.src='logo.png'" class="h-32 rounded shadow-sm">`;
    } else if (imgContainer) {
        imgContainer.innerHTML = '<div class="h-32 w-32 bg-surface-hover flex flex-center rounded border border-dashed border-divider-color text-secondary">No Image</div>';
    }

    const editForm = getById('editListingForm');
    if (editForm) {
        editForm.addEventListener('submit', (e) => handleEditListing(e, listingId));
    }
};

async function handleEditListing(e, id) {
    e.preventDefault();
    const currentUser = AgriAidAuth.requireAuth(['farmer']);
    if (!currentUser) return;

    // Get listing from localStorage
    const listings = AgriAidUtils.getLocalData('agriaid_listings', []);
    let existingListing = listings.find(l => l.id === id);
    
    if (!existingListing) {
        AgriAidAuth.showAlert('error', 'Edit Failed', 'Listing not found.');
        return;
    }

    if (existingListing.farmerId !== currentUser.id) {
        AgriAidAuth.showAlert('error', 'Access Denied', 'You are not authorized to edit this listing.');
        return;
    }

    const imageEl = document.getElementById('prodImage');
    const imageFile = imageEl && imageEl.files && imageEl.files[0];
    let images = normalizeListingImages(existingListing.images);

    if (imageFile) {
        try {
            const base64 = await AgriAidUtils.handleImageUpload(imageFile);
            images = [base64];
        } catch (err) {
            AgriAidAuth.showAlert('error', 'Upload Failed', err);
            return;
        }
    }

    const updatedListing = {
        ...existingListing,
        name: document.getElementById('prodName').value.trim(),
        category: document.getElementById('prodCategory').value,
        description: document.getElementById('prodDesc').value.trim(),
        price: parseFloat(document.getElementById('prodPrice').value),
        unit: document.getElementById('prodUnit').value,
        quantity: parseInt(document.getElementById('prodQty').value),
        images,
        location: currentUser.farmerDetails?.location || currentUser.address || currentUser.profile?.address || 'Local Community',
        available: true,
        status: 'active',
        updatedAt: new Date().toISOString()
    };

    if (!updatedListing.name || isNaN(updatedListing.price) || isNaN(updatedListing.quantity)) {
        AgriAidAuth.showAlert('error', 'Validation Error', 'Please fill in all required fields correctly.');
        return;
    }

    try {
        // Update in localStorage
        const listingIndex = listings.findIndex(l => l.id === id);
        if (listingIndex !== -1) {
            listings[listingIndex] = updatedListing;
            AgriAidUtils.setLocalData('agriaid_listings', listings);
        }
        
        // Also try API if available
        try {
            await AgriAidAPI.updateListing(id, updatedListing);
        } catch (apiError) {
            console.log('Note: API update listing failed, but updated in localStorage:', apiError);
        }
        
        AgriAidAuth.showAlert('success', 'Listing Updated', 'Your changes have been saved.');
        setTimeout(() => {
            window.location.href = 'farmer-listings.html';
        }, 1500);
        return;
    } catch (error) {
        console.error('Update listing error:', error);
        AgriAidAuth.showAlert('error', 'Update Failed', error.message || 'Unable to update listing.');
    }
}

window.deleteFarmerListing = async function (id) {
    if (!confirm('Delete this listing?')) return;

    try {
        // Delete from localStorage
        const listings = AgriAidUtils.getLocalData('agriaid_listings', []);
        const filteredListings = listings.filter(l => l.id !== id);
        AgriAidUtils.setLocalData('agriaid_listings', filteredListings);
        
        // Also try API if available
        try {
            await AgriAidAPI.deleteListing(id);
        } catch (apiError) {
            console.log('Note: API delete listing failed, but deleted from localStorage:', apiError);
        }
        
        AgriAidAuth.showAlert('success', 'Listing Deleted', 'Your product has been removed.');
        window.loadFarmerListings(); // Refresh
        return;
    } catch (error) {
        console.error('Delete listing error:', error);
        AgriAidAuth.showAlert('error', 'Delete Failed', error.message || 'Unable to remove listing.');
    }
};

async function handleAddListing(e) {
    e.preventDefault();

    const currentUser = AgriAidAuth.requireAuth(['farmer']);
    if (!currentUser) return;

    // Strict verification check
    if (!currentUser.verified) {
        AgriAidAuth.showAlert('warning', 'Verification Required', 'Your producer account must be verified by the MAO before you can post listings.');
        return;
    }

    // Check if farmer profile is complete
    if (!currentUser.farmerDetails || 
        !currentUser.farmerDetails.farmName ||
        !currentUser.farmerDetails.farmSize ||
        !currentUser.farmerDetails.farmType ||
        !currentUser.farmerDetails.location) {
        AgriAidAuth.showAlert('warning', 'Incomplete Profile', 'Please complete your basic farm details (Farm Name, Size, Type, Location) in your profile before posting listings.');
        window.location.href = 'farmer-profile.html';
        return;
    }

    const imageEl = document.getElementById('prodImage');
    const imageFile = imageEl && imageEl.files && imageEl.files[0];
    const images = [];

    if (imageFile) {
        try {
            const base64 = await AgriAidUtils.handleImageUpload(imageFile);
            images.push(base64);
        } catch (err) {
            console.error(err);
            AgriAidAuth.showAlert('error', 'Upload Failed', err);
            return;
        }
    }

    const newListing = {
        id: 'listing_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        name: document.getElementById('prodName').value.trim(),
        category: document.getElementById('prodCategory').value,
        description: document.getElementById('prodDesc').value.trim(),
        price: parseFloat(document.getElementById('prodPrice').value),
        unit: document.getElementById('prodUnit').value,
        quantity: parseInt(document.getElementById('prodQty').value),
        available: true,
        status: 'active',
        images,
        location: currentUser.farmerDetails?.location || currentUser.address || currentUser.profile?.address || 'Local Community',
        farmerId: currentUser.id,
        farmerName: currentUser.name,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    // Validation
    if (!newListing.name || isNaN(newListing.price) || isNaN(newListing.quantity)) {
        AgriAidAuth.showAlert('error', 'Validation Error', 'Please fill in all required fields correctly.');
        return;
    }

    try {
        // Save to localStorage immediately
        const listings = AgriAidUtils.getLocalData('agriaid_listings', []);
        listings.push(newListing);
        AgriAidUtils.setLocalData('agriaid_listings', listings);
        
        // Also try API if available
        try {
            await AgriAidAPI.createListing(newListing);
        } catch (apiError) {
            console.log('Note: API create listing failed, but saved to localStorage:', apiError);
        }
        
        AgriAidAuth.showAlert('success', 'Listing Created', 'Your product is now live!');
        setTimeout(() => {
            window.location.href = 'farmer-listings.html';
        }, 1500);
        return;
    } catch (error) {
        console.error('Create listing error:', error);
        AgriAidAuth.showAlert('error', 'Creation Failed', error.message || 'Unable to post listing.');
    }
}


// ---------------------------
// Orders Logic
// ---------------------------
window.loadFarmerOrders = function () {
    const currentUser = AgriAidAuth.requireAuth(['farmer']);
    if (!currentUser) return;

    updateFarmerOrderBadge();

    const orders = AgriAidUtils.getLocalData('agriaid_orders', []);
    const myOrders = orders.filter(o => o.farmerId === currentUser.id);

    // Sort: newest first
    myOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const container = document.getElementById('ordersContainer');
    if (!container) return;

    if (myOrders.length === 0) {
        container.innerHTML = `
            <div class="card">
                <div class="card-body flex flex-col items-center justify-center py-20 text-center">
                    <div class="w-20 h-20 bg-surface-hover rounded-full flex flex-center text-4xl mb-6 grayscale opacity-40"><i class="ri-file-list-3-line"></i></div>
                    <h3 class="text-xl font-bold text-secondary mb-2">No orders yet</h3>
                    <p class="text-sm text-tertiary max-w-xs">When customers purchase your products, they will appear here for processing.</p>
                </div>
            </div>
        `;
        return;
    }

    container.innerHTML = myOrders.map((o, idx) => `
        <div class="card mb-6 overflow-hidden border border-divider-color animate-slide-up" style="animation-delay: ${idx * 0.1}s">
            <div class="card-header flex flex-between bg-surface-hover/30 py-4 px-6 border-b">
                <div class="flex items-center gap-4">
                    <div class="w-12 h-12 rounded-xl bg-white border border-divider-color shadow-sm flex flex-center text-xl text-primary"><i class="ri-box-3-line"></i></div>
                    <div>
                        <div class="flex items-center gap-2 mb-0.5">
                            <h3 class="font-bold text-primary-dark m-0">Order #${o.id.substring(o.id.length - 8).toUpperCase()}</h3>
                            <span class="badge ${getStatusBadgeClass(o.status)} badge-sm" style="font-size: 10px;">${AgriAidUtils.capitalize(o.status)}</span>
                        </div>
                        <div class="text-[11px] text-tertiary">
                            <span class="font-bold text-secondary">Buyer: ${o.buyerName}</span> • 
                            <span>${AgriAidUtils.formatDateTime(o.createdAt)}</span>
                        </div>
                    </div>
                </div>
                <div class="text-right">
                    <div class="text-xs text-tertiary mb-1">Total Amount</div>
                    <div class="text-xl font-bold text-primary">${AgriAidUtils.formatPrice(o.total)}</div>
                </div>
            </div>
            <div class="card-body p-0">
                <div class="table-container" style="box-shadow: none; border-radius: 0;">
                    <table class="table" style="background: transparent;">
                        <thead>
                            <tr style="background: var(--surface-hover-light);">
                                <th class="py-3 px-6 text-[10px] uppercase tracking-wider text-tertiary">Product Name</th>
                                <th class="py-3 px-2 text-[10px] uppercase tracking-wider text-tertiary text-center">Qty</th>
                                <th class="py-3 px-4 text-[10px] uppercase tracking-wider text-tertiary text-right">Unit Price</th>
                                <th class="py-3 px-6 text-[10px] uppercase tracking-wider text-tertiary text-right">Subtotal</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${o.items.map(i => `
                                <tr>
                                    <td class="py-4 px-6 border-b border-divider-color/50">
                                        <div class="font-bold text-sm text-secondary">${i.name}</div>
                                    </td>
                                    <td class="py-4 px-2 border-b border-divider-color/50 text-center">
                                        <span class="font-bold text-sm">${i.quantity}</span>
                                        <span class="text-[10px] text-tertiary">${i.unit}</span>
                                    </td>
                                    <td class="py-4 px-4 border-b border-divider-color/50 text-right text-sm text-tertiary">
                                        ${AgriAidUtils.formatPrice(i.price)}
                                    </td>
                                    <td class="py-4 px-6 border-b border-divider-color/50 text-right font-bold text-sm text-secondary">
                                        ${AgriAidUtils.formatPrice(i.price * i.quantity)}
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                
                <div class="p-6 bg-surface-hover/30 border-t border-divider-color">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <h4 class="text-sm font-bold text-secondary mb-2 flex items-center gap-2">
                                <i class="ri-phone-line text-primary"></i>
                                Buyer Contact
                            </h4>
                            <p class="text-sm text-tertiary">${o.buyerPhone || 'Not provided'}</p>
                        </div>
                        <div>
                            <h4 class="text-sm font-bold text-secondary mb-2 flex items-center gap-2">
                                <i class="ri-map-pin-line text-primary"></i>
                                Delivery Address
                            </h4>
                            <p class="text-sm text-tertiary">${o.deliveryAddress || 'Not provided'}</p>
                        </div>
                    </div>
                </div>
                
                <div class="p-6 bg-white flex justify-between items-center gap-4">
                    <div class="flex items-center gap-4 text-xs text-tertiary">
                        <div class="flex items-center gap-1">
                            <span class="w-2 h-2 rounded-full bg-divider-color"></span>
                            Payment: GCash
                        </div>
                        <div class="flex items-center gap-1">
                            <span class="w-2 h-2 rounded-full bg-divider-color"></span>
                            Method: Delivery
                        </div>
                    </div>
                    
                    <div class="flex gap-3">
                        ${o.status === 'pending' ? `
                             <button class="btn btn-sm btn-ghost text-error hover:bg-error/5 px-6 rounded-full" onclick="updateOrderStatus('${o.id}', 'cancelled')">Decline</button>
                             <button class="btn btn-sm btn-primary px-8 rounded-full shadow-md" onclick="updateOrderStatus('${o.id}', 'processing')">Accept Order</button>
                        ` : ''}
                        
                        ${o.status === 'processing' ? `
                             <button class="btn btn-sm btn-success px-8 rounded-full shadow-md" onclick="updateOrderStatus('${o.id}', 'completed')">Complete Delivery</button>
                        ` : ''}

                        ${['completed', 'cancelled'].includes(o.status) ? `
                             <button class="btn btn-sm btn-ghost px-6 rounded-full border" title="Details" disabled>Order ${AgriAidUtils.capitalize(o.status)}</button>
                        ` : ''}
                    </div>
                </div>
            </div>
        </div>
    `).join('');
};

function getStatusBadgeClass(status) {
    switch (status) {
        case 'pending': return 'badge-warning';
        case 'processing': return 'badge-info';
        case 'completed': return 'badge-success';
        case 'cancelled': return 'badge-error';
        default: return 'badge-secondary';
    }
}

window.updateOrderStatus = function (orderId, status) {
    const orders = AgriAidUtils.getLocalData('agriaid_orders', []);
    const index = orders.findIndex(o => o.id === orderId);

    if (index !== -1) {
        orders[index].status = status;
        AgriAidUtils.setLocalData('agriaid_orders', orders);
        AgriAidAuth.showAlert('success', 'Order Updated', `Order status changed to ${status}.`);
        loadFarmerOrders(); // Refresh
    }
};

// ---------------------------
// Sales Report Logic
// ---------------------------
window.loadFarmerSales = function () {
    const currentUser = AgriAidAuth.requireAuth(['farmer']);
    if (!currentUser) return;
    const orders = AgriAidUtils.getLocalData('agriaid_orders', []);
    const myOrders = orders.filter(o => o.farmerId === currentUser.id);
    const completed = myOrders.filter(o => o.status === 'completed');

    // Update Summary Stats
    const totalSales = completed.reduce((sum, o) => sum + o.total, 0);
    AgriAidUtils.safeSetText('totalEarnings', AgriAidUtils.formatPrice(totalSales));
    AgriAidUtils.safeSetText('totalCompleted', completed.length);

    // Mock Chart
    const ctx = document.getElementById('incomeChart');
    if (ctx) {
        // Destroy existing chart if it exists to prevent memory leaks/glitches
        if (window.myIncomeChart) window.myIncomeChart.destroy();

        window.myIncomeChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
                datasets: [{
                    label: 'Revenue (₱)',
                    data: [1500, 2300, 1800, 3200],
                    borderColor: '#10b981',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    fill: true,
                    tension: 0.4,
                    borderWidth: 3,
                    pointBackgroundColor: '#10b981',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
                    x: { grid: { display: false } }
                }
            }
        });
    }

    // Populate Sales Table
    const tbody = document.getElementById('salesTableBody');
    if (tbody) {
        if (completed.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center py-12 text-tertiary">No completed sales recorded yet.</td></tr>';
            return;
        }

        tbody.innerHTML = completed.map(o => `
            <tr class="hover:bg-surface-hover/50 transition-colors">
                <td class="py-4 px-6 border-b border-divider-color/50 text-sm font-medium">${AgriAidUtils.formatDate(o.createdAt)}</td>
                <td class="py-4 px-6 border-b border-divider-color/50 font-bold text-sm">#${o.id.substring(o.id.length - 8).toUpperCase()}</td>
                <td class="py-4 px-6 border-b border-divider-color/50 text-sm text-secondary">${o.buyerName}</td>
                <td class="py-4 px-6 border-b border-divider-color/50 font-bold text-primary text-sm">${AgriAidUtils.formatPrice(o.total)}</td>
            </tr>
        `).join('');
    }
};
// ---------------------------
// Messaging Logic
// ---------------------------
window.loadFarmerMessages = async function () {
    const user = AgriAidAuth.requireAuth(['farmer']);
    if (!user) return;

    const contactList = getById('contactList');
    
    // Try to fetch messages from API first
    let messages = [];
    try {
        const response = await AgriAidAPI.getMessages();
        console.log('API messages response:', response);
        if (response && response.data) {
            messages = Array.isArray(response.data) ? response.data : [];
        }
    } catch (error) {
        console.error('Failed to fetch messages from API:', error);
        // Fallback to localStorage
        messages = AgriAidUtils.getLocalData('agriaid_messages', []);
        console.log('Using localStorage messages:', messages);
    }

    console.log('All messages:', messages);
    console.log('Current farmer ID:', user.id);

    // Find all users this farmer has messaged with
    const interactions = messages.filter(m => m.senderId === user.id || m.receiverId === user.id);
    console.log('Interactions:', interactions);
    
    const contactIds = [...new Set(interactions.map(m => m.senderId === user.id ? m.receiverId : m.senderId))];
    console.log('Contact IDs:', contactIds);

    // Build contacts from message data
    const myContacts = [];
    
    for (const contactId of contactIds) {
        // Find messages with this contact
        const contactMessages = messages.filter(m =>
            (m.senderId === user.id && m.receiverId === contactId) ||
            (m.senderId === contactId && m.receiverId === user.id)
        );
        
        let contactName = 'Buyer';
        
        // Get contact name from message (backend now includes senderName/receiverName)
        for (const msg of contactMessages) {
            // If the contact is the sender of the message, use their name
            if (msg.senderId === contactId && msg.senderName) {
                contactName = msg.senderName;
                break;
            }
            // If the contact is the receiver and farmer sent it, use receiverName
            if (msg.receiverId === contactId && msg.receiverName) {
                contactName = msg.receiverName;
                break;
            }
        }
        
        // If still just "Buyer", try localStorage fallback (not API to avoid getting wrong user)
        if (contactName === 'Buyer') {
            try {
                const localUsers = AgriAidAuth.getUsers();
                const localUser = localUsers.find(u => u.id === contactId);
                if (localUser) {
                    contactName = localUser.name;
                    console.log('Got name from localStorage for', contactId, ':', contactName);
                }
            } catch (err) {
                console.error('Failed to get local user:', err);
            }
        }
        
        const lastMsg = contactMessages.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
        
        console.log('Final contact:', contactId, 'Name:', contactName);
        
        myContacts.push({
            id: contactId,
            name: contactName,
            messages: contactMessages
        });
    }

    console.log('My contacts:', myContacts);

    if (myContacts.length === 0) {
        if (contactList) {
            contactList.innerHTML = `
                <div class="flex flex-col items-center justify-center p-12 text-center h-full opacity-40">
                    <div class="text-4xl mb-2"><i class="ri-inbox-line"></i></div>
                    <p class="text-xs font-bold">Inbox empty</p>
                </div>
            `;
        }
        return;
    }

    if (contactList) {
        contactList.innerHTML = myContacts.map(contact => {
            const lastMsg = contact.messages.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];

            return `
                <div class="p-4 border-b hover:bg-surface-hover cursor-pointer transition-colors relative group" onclick="loadChatWith('${contact.id}', '${contact.name}')">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-full bg-primary-light flex flex-center text-xs font-bold text-white shadow-sm ring-2 ring-white ring-offset-1">
                            ${contact.name.charAt(0).toUpperCase()}
                        </div>
                        <div class="flex-1 min-w-0">
                            <div class="flex justify-between items-baseline mb-0.5">
                                <div class="font-bold text-sm truncate">${contact.name}</div>
                                ${lastMsg ? `<div class="text-[10px] text-tertiary font-medium">${AgriAidUtils.getTimeAgo(lastMsg.timestamp)}</div>` : ''}
                            </div>
                            <div class="text-[11px] text-secondary truncate pr-4 opacity-80">${lastMsg ? lastMsg.content : 'No messages yet'}</div>
                        </div>
                        <div class="w-1.5 h-1.5 rounded-full bg-primary opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    </div>
                </div>
            `;
        }).join('');
    }
};

window.loadChatWith = function (id, name) {
    const display = getById('messageDisplay');
    if (!display) return;

    // Use inline styles to guarantee layout
    display.innerHTML = `
        <div style="display: flex; flex-direction: column; height: 100%;">
            <div class="p-4 border-b font-bold bg-gray-50 flex flex-between" style="flex-shrink: 0;">
                <span>Chat with ${name}</span>
                <span class="badge badge-success badge-sm">Online</span>
            </div>
            <div id="chatBubbles" style="flex: 1; padding: 1rem; overflow-y: auto; background: #f9fafb;">
                <!-- Messages will be rendered here -->
            </div>
            <div class="p-4 border-t" style="flex-shrink: 0; display: flex; gap: 0.5rem;">
                <input type="text" id="messageInput" class="form-input" style="flex: 1;" placeholder="Type a message...">
                <button class="btn btn-primary" onclick="sendFarmerMessage('${id}')">Send</button>
            </div>
        </div>
    `;

    renderFarmerChatBubbles(id);

    // Enter key listener
    const input = document.getElementById('messageInput');
    if (input) {
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') sendFarmerMessage(id);
        });
    }
    
    // Auto-refresh messages every 2 seconds
    if (window.farmerChatInterval) clearInterval(window.farmerChatInterval);
    window.farmerChatInterval = setInterval(() => renderFarmerChatBubbles(id), 2000);
};

async function renderFarmerChatBubbles(contactId) {
    const user = await AgriAidAuth.getCurrentUser();
    if (!user) {
        console.error('No user found');
        return;
    }
    
    let messages = [];
    
    // Try to fetch from API first
    try {
        const response = await AgriAidAPI.getMessages();
        console.log('API getMessages response:', response);
        if (response && response.data) {
            messages = Array.isArray(response.data) ? response.data : [];
        }
    } catch (error) {
        console.error('Failed to fetch messages from API:', error);
        // Fallback to localStorage
        messages = AgriAidUtils.getLocalData('agriaid_messages', []);
        console.log('Using localStorage messages:', messages);
    }
    
    console.log('All messages:', messages);
    console.log('Current user ID:', user.id, 'Current contact ID:', contactId);
    
    const filtered = messages.filter(m =>
        (m.senderId === user.id && m.receiverId === contactId) ||
        (m.senderId === contactId && m.receiverId === user.id)
    ).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    console.log('Filtered messages:', filtered);

    const container = document.getElementById('chatBubbles');
    if (!container) return;

    if (filtered.length === 0) {
        container.innerHTML = '<div class="text-center p-8 text-secondary">No messages yet.</div>';
        return;
    }

    container.innerHTML = filtered.map(m => {
        const isSent = m.senderId === user.id;
        return `
            <div class="message-bubble ${isSent ? 'sent text-right' : 'received'} mb-4">
                <div class="inline-block max-w-xs text-left">
                    <p class="p-3 ${isSent ? 'bg-primary text-white rounded-tr-none' : 'bg-white text-secondary rounded-tl-none border'} rounded-lg shadow-sm">
                        ${m.content}
                    </p>
                    <div class="text-xs text-tertiary mt-1 ${isSent ? 'text-right' : ''}">${AgriAidUtils.formatTime(m.timestamp)}</div>
                </div>
            </div>
        `;
    }).join('');

    // Scroll to bottom
    container.scrollTop = container.scrollHeight;
}

window.sendFarmerMessage = async function (receiverId) {
    const input = document.getElementById('messageInput');
    const content = input.value.trim();
    if (!content) return;

    const user = await AgriAidAuth.getCurrentUser();
    if (!user) {
        console.error('No user logged in');
        return;
    }
    
    console.log('Sending message from farmer:', user.id, 'to:', receiverId, 'content:', content);

    try {
        // Try to send via API first
        console.log('Attempting to send via API...');
        const response = await AgriAidAPI.sendMessage({
            receiverId: receiverId,
            content: content
        });

        console.log('API Response:', response);

        if (response.data || response.message) {
            console.log('Message sent successfully via API');
            input.value = '';
            await renderFarmerChatBubbles(receiverId);
        } else {
            throw new Error('Invalid response');
        }
    } catch (error) {
        console.error('API send failed, error:', error);
        // Fallback to localStorage if API fails
        console.log('Using localStorage fallback');
        const messages = AgriAidUtils.getLocalData('agriaid_messages', []);

        const newMsg = {
            id: 'msg_' + Date.now(),
            senderId: user.id,
            senderName: user.name,
            receiverId: receiverId,
            content: content,
            timestamp: new Date().toISOString(),
            read: false
        };

        console.log('Created local message:', newMsg);
        messages.push(newMsg);
        AgriAidUtils.setLocalData('agriaid_messages', messages);
        input.value = '';

        await renderFarmerChatBubbles(receiverId);
    }
};

// ---------------------------
// Reviews Logic
// Review Reviews Logic
window.loadFarmerReviews = function () {
    const user = AgriAidAuth.requireAuth(['farmer']);
    if (!user) return;

    const reviews = AgriAidUtils.getLocalData('agriaid_reviews', []);
    console.log('All reviews in localStorage:', reviews);
    console.log('Current farmer ID:', user.id);
    
    const myReviews = reviews.filter(r => {
        console.log('Checking review:', r, 'farmerId:', r.farmerId, 'matches:', r.farmerId === user.id);
        return r.farmerId === user.id;
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    console.log('Filtered reviews for farmer:', myReviews);

    // Calculate Stats
    const totalReviews = myReviews.length;
    const avgRating = totalReviews === 0 ? 0 : (myReviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / totalReviews).toFixed(1);

    // Update Average Display
    const avgDisplay = document.getElementById('avgRatingValue');
    if (avgDisplay) {
        avgDisplay.textContent = avgRating;
        let stars = '';
        for (let i = 0; i < 5; i++) stars += i < Math.round(avgRating) ? '<i class="ri-star-fill"></i>' : '<i class="ri-star-line"></i>';
        if (avgDisplay.nextElementSibling) {
            avgDisplay.nextElementSibling.innerHTML = stars;
        }
    }

    // Render Recent Feedback
    const feed = document.getElementById('reviewsFeed');
    if (feed) {
        if (totalReviews === 0) {
            feed.innerHTML = '<p class="text-center p-8 text-secondary">No reviews yet.</p>';
        } else {
            feed.innerHTML = myReviews.map(r => `
                <div class="p-6 border-b border-divider-color/50 hover:bg-surface-hover/30 transition-colors last:border-0">
                    <div class="flex justify-between items-start mb-3">
                        <div>
                            <h4 class="font-bold text-secondary mb-1">${r.comment ? '"' + r.comment.substring(0, 50) + (r.comment.length > 50 ? '...' : '') + '"' : 'Rating Only'}</h4>
                            <div class="text-warning text-xs flex gap-0.5">${(() => {
                    let stars = '';
                    const rating = Number(r.rating) || 0;
                    for (let i = 0; i < 5; i++) stars += i < rating ? '<i class="ri-star-fill"></i>' : '<i class="ri-star-line"></i>';
                    return stars;
                })()}</div>
                        </div>
                        <span class="text-[10px] font-bold text-tertiary uppercase tracking-wider">${AgriAidUtils.getTimeAgo(r.createdAt)}</span>
                    </div>
                    ${r.comment ? `<p class="text-sm text-secondary leading-relaxed mb-4">${r.comment}</p>` : ''}
                    <div class="flex items-center gap-2">
                        <div class="w-6 h-6 rounded-full bg-secondary-light flex flex-center text-[10px] text-white font-bold">
                            ${(r.buyerName || 'U').charAt(0).toUpperCase()}
                        </div>
                        <span class="text-xs font-bold text-tertiary">${r.buyerName || 'Anonymous'}</span>
                    </div>
                </div>
            `).join('');
        }
    }
};
