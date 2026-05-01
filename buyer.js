// ===========================
// Buyer Portal Logic
// ===========================

function normalizeBuyerImages(images) {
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

async function fetchBuyerListings(filters = {}) {
    const response = await AgriAidAPI.getListings(filters);
    return response.data || response.listings || [];
}

function normalizeCartResponse(response) {
    return Array.isArray(response) ? response : response?.data || [];
}

// Shared: Init
async function updateCartBadge() {
    try {
        const response = await AgriAidAPI.getCart();
        const cart = normalizeCartResponse(response);
        const badge = document.getElementById('cartBadge');
        if (badge) {
            badge.textContent = cart.length;
            badge.style.display = cart.length > 0 ? 'inline-block' : 'none';

            // Add bounce animation if quantity increased
            const prevCount = parseInt(badge.dataset.count || '0');
            if (cart.length > prevCount) {
                badge.classList.remove('animate-bounce-in');
                void badge.offsetWidth; // trigger reflow
                badge.classList.add('animate-bounce-in');
            }
            badge.dataset.count = cart.length;
        }
    } catch (error) {
        console.error('Error updating cart badge:', error);
    }
}

// Navbar Scroll Effect
window.addEventListener('scroll', () => {
    const nav = document.querySelector('.navbar');
    if (nav) {
        if (window.scrollY > 50) {
            nav.classList.add('scrolled');
        } else {
            nav.classList.remove('scrolled');
        }
    }
});

// Side Drawer Cart Logic
window.toggleCartDrawer = function (open = null) {
    const drawer = document.getElementById('cartDrawer');
    const overlay = document.getElementById('drawerOverlay');
    if (!drawer || !overlay) return;

    const shouldOpen = open !== null ? open : !drawer.classList.contains('open');

    if (shouldOpen) {
        drawer.classList.add('open');
        overlay.classList.add('active');
        renderSideCart();
    } else {
        drawer.classList.remove('open');
        overlay.classList.remove('active');
    }
};

async function renderSideCart() {
    try {
        const response = await AgriAidAPI.getCart();
        const cart = normalizeCartResponse(response);
        const body = document.getElementById('drawerBody');
        const totalEl = document.getElementById('drawerTotal');
        if (!body || !totalEl) return;

        if (cart.length === 0) {
            body.innerHTML = `
                <div class="flex flex-col items-center justify-center h-64 text-secondary text-center animate-fade-in">
                    <div class="w-16 h-16 bg-surface-hover rounded-full flex flex-center text-4xl mb-4"><i class="ri-shopping-cart-2-line"></i></div>
                    <h3 class="text-xl font-bold mb-1">Your cart is empty</h3>
                    <p class="text-[11px] opacity-70">Browse our marketplace to add items to your cart.</p>
                    <button class="btn btn-sm btn-ghost mt-4 text-primary font-bold" onclick="toggleCartDrawer(false); window.location.href='buyer-browse.html'">Start Shopping</button>
                </div>
            `;
            totalEl.textContent = '₱0.00';
            return;
        }

        let total = 0;
        body.innerHTML = cart.map((item, index) => {
            total += item.price * item.quantity;
            return `
                <div class="cart-item-drawer stagger-1" style="animation-delay: ${index * 0.05}s">
                    <div class="cart-item-img flex flex-center overflow-hidden">
                        ${item.image ? `<img src="${item.image}" class="w-full h-full object-cover">` : '<span class="text-2xl"><i class="ri-plant-line"></i></span>'}
                    </div>
                    <div class="flex-1 min-w-0">
                        <div class="flex justify-between items-start gap-2 mb-1">
                            <h4 class="font-bold text-sm truncate" title="${item.name}">${item.name}</h4>
                            <button class="remove-item-btn" onclick="removeSideCartItem('${item.id}')" title="Remove item">✕</button>
                        </div>
                        <div class="text-[11px] text-tertiary mb-2">${AgriAidUtils.formatPrice(item.price)} / ${item.unit || 'unit'}</div>
                        
                        <div class="flex items-center justify-between">
                            <div class="qty-controls">
                                <button class="qty-btn" onclick="updateSideCartQty('${item.id}', -1)">−</button>
                                <input type="number" class="qty-input" value="${item.quantity}" min="1" max="${item.maxQuantity || 999}" onchange="setCartQty('${item.id}', this.value)">
                                <button class="qty-btn" onclick="updateSideCartQty('${item.id}', 1)">+</button>
                            </div>
                            <div class="text-sm font-bold text-primary">${AgriAidUtils.formatPrice(item.price * item.quantity)}</div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        totalEl.textContent = AgriAidUtils.formatPrice(total);
    } catch (error) {
        console.error('Error rendering cart:', error);
        const body = document.getElementById('drawerBody');
        const totalEl = document.getElementById('drawerTotal');
        if (body) body.innerHTML = '<div class="text-center text-secondary p-4">Error loading cart</div>';
        if (totalEl) totalEl.textContent = '₱0.00';
    }
}

window.updateSideCartQty = async function (itemId, delta) {
    try {
        const response = await AgriAidAPI.getCart();
        const cart = normalizeCartResponse(response);
        const item = cart.find(item => item.id === itemId);
        if (!item) return;

        const newQuantity = item.quantity + delta;
        if (newQuantity <= 0) {
            await AgriAidAPI.removeFromCart(itemId);
        } else {
            await AgriAidAPI.updateCartItem(itemId, { quantity: newQuantity });
        }

        updateCartBadge();
        renderSideCart();
    } catch (error) {
        console.error('Error updating cart quantity:', error);
    }
};

window.setCartQty = async function (itemId, newQtyValue) {
    try {
        const newQuantity = parseInt(newQtyValue) || 1;
        if (newQuantity <= 0) {
            await AgriAidAPI.removeFromCart(itemId);
        } else {
            await AgriAidAPI.updateCartItem(itemId, { quantity: newQuantity });
        }

        updateCartBadge();
        renderSideCart();
        await renderCartItems();
    } catch (error) {
        console.error('Error setting cart quantity:', error);
    }
};

window.removeSideCartItem = async function (itemId) {
    try {
        await AgriAidAPI.removeFromCart(itemId);
        renderSideCart();
        updateCartBadge();
    } catch (error) {
        console.error('Error removing cart item:', error);
    }
};

// ---------------------------
// Dashboard Logic
// ---------------------------
window.loadBuyerDashboard = async function () {
    const user = AgriAidAuth.requireAuth(['buyer']);
    if (!user) return;
    const welcomeEl = AgriAidUtils.getById('welcomeName'); if (welcomeEl) welcomeEl.textContent = user.name;
    const avatarEl = AgriAidUtils.getById('userAvatar'); if (avatarEl) avatarEl.textContent = user.name.charAt(0);

    updateCartBadge();

    try {
        // Recent Orders - Load from localStorage
        const allOrders = AgriAidUtils.getLocalData('agriaid_orders', []);
        const myOrders = allOrders.filter(o => o.buyerId === user.id);

        const orderList = document.getElementById('recentOrdersList');
        if (myOrders.length === 0) {
            orderList.innerHTML = '<div class="col-span-full card p-10 text-center text-secondary bg-surface-hover border-dashed">No orders yet. Start your agricultural journey!</div>';
        } else {
            orderList.innerHTML = myOrders.slice(0, 2).map(o => `
                <div class="card p-5 flex flex-between items-center group hover-scale border-l-4 ${o.status === 'completed' ? 'border-l-success' : 'border-l-warning'}">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-2xl bg-surface-hover flex flex-center text-xl"><i class="ri-box-3-line"></i></div>
                        <div>
                             <div class="font-bold text-primary">Order #${o.id.substring(o.id.length - 6)}</div>
                             <div class="text-xs text-tertiary font-medium">${AgriAidUtils.formatDate(o.createdAt)} • ${o.items ? o.items.length : 0} Items</div>
                        </div>
                    </div>
                    <div class="text-right">
                         <div class="font-bold text-lg">${AgriAidUtils.formatPrice(o.total)}</div>
                         <span class="badge ${o.status === 'completed' ? 'badge-success' : 'badge-warning'} badge-sm">${AgriAidUtils.capitalize(o.status)}</span>
                    </div>
                </div>
            `).join('');
        }

        // New Arrivals
        const active = await fetchBuyerListings({ status: 'active', available: true, sort: 'newest', limit: 4 });

        const grid = document.getElementById('newArrivalsGrid');
        console.log('[Buyer Dashboard] newArrivals count', active.length, active.map(l => l.id));
        if (active.length === 0) {
            grid.innerHTML = '<div class="col-span-full card p-10 text-center text-secondary bg-surface-hover border-dashed">No new arrivals available right now. Please check back soon.</div>';
        } else {
            grid.innerHTML = active.map(l => createProductCard(l)).join('');
        }
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        // Fallback to empty state
        const orderList = document.getElementById('recentOrdersList');
        if (orderList) orderList.innerHTML = '<div class="col-span-full card p-10 text-center text-secondary bg-surface-hover border-dashed">Error loading orders</div>';
        
        const grid = document.getElementById('newArrivalsGrid');
        if (grid) grid.innerHTML = '<div class="col-span-full card p-10 text-center text-secondary bg-surface-hover border-dashed">Error loading listings</div>';
    }
};


window.quickAddToCart = async function (e, id) {
    if (e) e.stopPropagation();
    try {
        await AgriAidAPI.addToCart({ productId: id, quantity: 1 });
        updateCartBadge();
        toggleCartDrawer(true);
    } catch (error) {
        console.error('Error adding to cart:', error);
        alert('Failed to add item to cart. Please try again.');
    }
};

function createProductCard(product) {
    const imageList = normalizeBuyerImages(product.images);
    const hasImage = imageList.length > 0;
    const ratingNum = Math.round(Number(product.rating) || 0);
    const starRating = '★'.repeat(ratingNum) + '☆'.repeat(Math.max(0, 5 - ratingNum));

    return `
        <div class="card overflow-hidden group hover-scale animate-slide-up" style="padding: 0; border: 1px solid var(--border-color); display: flex; flex-direction: column;">
            <div class="relative h-56 overflow-hidden bg-surface-hover">
                ${hasImage
            ? `<img src="${imageList[0]}" alt="${product.name}" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110">`
            : `<div class="w-full h-full flex flex-center text-5xl opacity-40"><i class="ri-plant-line"></i></div>`
        }
                
                <!-- Action Hover Overlay -->
                <div class="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-center gap-3 z-10">
                    <button class="btn btn-sm btn-primary rounded-full px-5 shadow-lg" onclick="quickAddToCart(event, '${product.id}')">
                        <span><i class="ri-shopping-cart-2-line"></i></span> Add
                    </button>
                    <button class="btn btn-sm btn-ghost rounded-full px-5 bg-white/90 hover:bg-white shadow-lg text-primary" onclick="openQuickView('${product.id}')">
                        Quick View
                    </button>
                </div>

                <!-- Category Badge -->
                <div class="absolute top-3 left-3 z-10">
                    <span class="badge badge-primary shadow-sm bg-primary/90 backdrop-blur-sm border-none uppercase text-[10px] tracking-wider px-2 py-1">${AgriAidUtils.capitalize(product.category)}</span>
                </div>
            </div>

            <div class="p-5 flex-1 flex flex-col">
                <div class="flex flex-between items-start mb-2 gap-2">
                    <h3 class="font-bold text-lg mb-0 leading-tight flex-1" style="margin: 0;">${product.name}</h3>
                    <div class="text-primary font-bold text-lg whitespace-nowrap">${AgriAidUtils.formatPrice(product.price)}</div>
                </div>

                <div class="flex items-center gap-2 mb-4">
                    <span class="text-warning text-sm leading-none">${starRating}</span>
                    <span class="text-xs text-tertiary">/ ${product.unit}</span>
                </div>

                <div class="mt-auto pt-4 border-t flex flex-between items-center">
                    <div class="flex items-center gap-2">
                        <div class="w-7 h-7 rounded-full bg-primary-light flex flex-center text-[10px] text-white font-bold shadow-sm">
                            ${product.farmerName ? product.farmerName.charAt(0).toUpperCase() : 'F'}
                        </div>
                        <span class="text-xs text-secondary font-semibold">${product.farmerName || 'Farmer'}</span>
                    </div>
                    <a href="buyer-product.html?id=${product.id}" class="text-primary text-xs font-bold hover:underline transition-all">View Details →</a>
                </div>
            </div>
        </div>
    `;
}


window.openQuickView = async function (productId) {
    try {
        const response = await AgriAidAPI.getListing(productId);
        const product = response.listing || response;
        if (!product || !product.id) return;

        let overlay = document.getElementById('quickViewOverlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'quickViewOverlay';
            overlay.className = 'drawer-overlay active flex flex-center p-4';
            overlay.onclick = (e) => { if (e.target === overlay) closeQuickView(); };

            const card = document.createElement('div');
            card.className = 'card max-w-4xl w-full grid grid-2 gap-0 overflow-hidden animate-scale-in';
            card.id = 'quickViewCard';
            card.style.padding = '0';

            overlay.appendChild(card);
            document.body.appendChild(overlay);
        }

        const card = document.getElementById('quickViewCard');
        card.innerHTML = `
            <div class="h-96 md:h-full bg-surface-hover flex flex-center relative">
                ${normalizeBuyerImages(product.images).length > 0
                ? `<img src="${normalizeBuyerImages(product.images)[0]}" class="w-full h-full object-cover">`
                : `<span class="text-6xl text-tertiary">🌾</span>`
            }
                <button class="btn btn-icon btn-ghost absolute top-4 left-4 bg-white/50 backdrop-blur" onclick="closeQuickView()">✕</button>
            </div>
        <div class="p-8 flex flex-col">
            <div class="mb-2">
                <span class="badge badge-secondary mb-2">${AgriAidUtils.capitalize(product.category)}</span>
                <h2 class="text-3xl font-bold mb-1">${product.name}</h2>
                <p class="text-secondary mb-4">Freshly grown by <span class="text-primary font-bold">${product.farmerName}</span></p>
            </div>
            
            <div class="text-2xl font-bold text-primary mb-4">${AgriAidUtils.formatPrice(product.price)} <span class="text-sm text-tertiary font-normal">/ ${product.unit}</span></div>
            
            <p class="text-secondary flex-1 mb-6 line-clamp-4">${product.description || 'No description available for this product.'}</p>
            
            <div class="grid grid-2 gap-4 mt-auto">
                <a href="buyer-product.html?id=${product.id}" class="btn btn-outline">View Details</a>
                <button class="btn btn-primary" onclick="quickAddToCart(null, '${product.id}'); closeQuickView();">Add to Cart</button>
            </div>
        </div>
    `;

    overlay.style.display = 'flex';
    } catch (error) {
        console.error('Error opening quick view:', error);
    }
};

window.closeQuickView = function () {
    const overlay = document.getElementById('quickViewOverlay');
    if (overlay) overlay.style.display = 'none';
};


// ---------------------------
// Browse Logic
// ---------------------------
window.loadBuyerBrowse = function () {
    updateCartBadge();
    // Parse URL params for category
    const urlParams = new URLSearchParams(window.location.search);
    const catParam = urlParams.get('category');

    // Setup Search/Filters
    AgriAidUtils.onId('searchBar', 'keyup', (e) => { if (e.key === 'Enter') renderProducts(); });

    renderProducts(catParam);
};

window.handleSearch = function () {
    renderProducts();
};

window.renderProducts = async function (initialCategory = null) {
    try {
        // Filters
        const searchEl = AgriAidUtils.getById('searchBar');
        const query = searchEl ? (searchEl.value || '').toLowerCase() : '';
        const sortEl = AgriAidUtils.getById('sortFilter');
        const sort = sortEl ? sortEl.value : '';

        // Build API filters
        const filters = {
            status: 'active',
            available: true,
            search: query || undefined,
            category: initialCategory || undefined,
            sort: sort || 'newest'
        };

        // Remove undefined filters
        Object.keys(filters).forEach(key => filters[key] === undefined && delete filters[key]);

        const products = await fetchBuyerListings(filters);

        console.log('[Buyer Browse] fetched products', products.length, filters);
        const grid = AgriAidUtils.getById('productGrid');
        if (!grid) return;
        if (products.length === 0) {
            grid.innerHTML = '<div class="col-span-full text-center p-12 text-secondary">No products found matching your criteria.</div>';
            return;
        }

        grid.innerHTML = products.map(p => createProductCard(p)).join('');
    } catch (error) {
        console.error('Error loading products:', error);
        const grid = AgriAidUtils.getById('productGrid');
        if (grid) grid.innerHTML = '<div class="col-span-full text-center p-12 text-secondary">Error loading products. Please try again.</div>';
    }
};


// ---------------------------
// Product Detail Logic
// ---------------------------
window.loadProductDetails = async function () {
    updateCartBadge();
    const urlParams = new URLSearchParams(window.location.search);
    const id = urlParams.get('id');

    if (!id) {
        alert('Product not found');
        window.location.href = 'buyer-browse.html';
        return;
    }

    try {
        const response = await AgriAidAPI.getListing(id);
        const product = response.listing || response;

        if (!product || !product.id) {
            document.getElementById('productDetailsContent').innerHTML = '<div class="p-8 text-center">Product not found.</div>';
            return;
        }

        // Render info
        const prodNameEl = AgriAidUtils.getById('prodName'); if (prodNameEl) prodNameEl.textContent = product.name;
        const prodCategoryEl = AgriAidUtils.getById('prodCategory'); if (prodCategoryEl) prodCategoryEl.textContent = AgriAidUtils.capitalize(product.category);
        const prodFarmerEl = AgriAidUtils.getById('prodFarmer'); if (prodFarmerEl) prodFarmerEl.textContent = product.farmerName;
        const prodPriceEl = AgriAidUtils.getById('prodPrice'); if (prodPriceEl) prodPriceEl.textContent = `${AgriAidUtils.formatPrice(product.price)} / ${product.unit}`;
        const prodDescEl = AgriAidUtils.getById('prodDesc'); if (prodDescEl) prodDescEl.textContent = product.description;
        const prodStockEl = AgriAidUtils.getById('prodStock'); if (prodStockEl) prodStockEl.textContent = `${product.quantity} ${product.unit} available`;
        const orderQtyEl = AgriAidUtils.getById('orderQty'); if (orderQtyEl) orderQtyEl.max = product.quantity;

        // Store current product ref
        window.currentProduct = product;

        // Image handling: show first image if available
        const imgEl = document.getElementById('prodImage');
        const placeholder = document.getElementById('prodImagePlaceholder');
        const productImages = normalizeBuyerImages(product.images);
        if (productImages.length > 0 && imgEl) {
            imgEl.src = productImages[0];
            imgEl.alt = product.name;
            imgEl.classList.remove('hidden');
            if (placeholder) placeholder.classList.add('hidden');
            imgEl.style.cursor = 'pointer';
            imgEl.onclick = () => openImageModal(productImages[0], product.name);
        } else {
            if (imgEl) imgEl.classList.add('hidden');
            if (placeholder) placeholder.classList.remove('hidden');
        }
    } catch (error) {
        console.error('Error loading product details:', error);
        document.getElementById('productDetailsContent').innerHTML = '<div class="p-8 text-center">Error loading product details.</div>';
    }
};

window.openImageModal = function (src, alt = '') {
    let overlay = document.getElementById('imageModalOverlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'imageModalOverlay';
        overlay.className = 'drawer-overlay active flex flex-center p-4';
        overlay.style.display = 'none';
        overlay.onclick = (e) => { if (e.target === overlay) closeImageModal(); };

        const modal = document.createElement('div');
        modal.className = 'card p-6 max-w-3xl w-full relative';
        modal.style.padding = '1.5rem';

        const img = document.createElement('img');
        img.id = 'imageModalImg';
        img.style.maxWidth = '100%';
        img.style.maxHeight = '80vh';
        img.style.borderRadius = '8px';
        img.style.boxShadow = '0 10px 30px rgba(0,0,0,0.3)';
        modal.appendChild(img);

        const closeBtn = document.createElement('button');
        closeBtn.className = 'btn btn-icon btn-ghost absolute top-4 right-4';
        closeBtn.textContent = '✕';
        closeBtn.onclick = closeImageModal;
        modal.appendChild(closeBtn);

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        document.addEventListener('keydown', function escHandler(e) {
            if (e.key === 'Escape') closeImageModal();
        });
    }

    const modalImg = document.getElementById('imageModalImg');
    if (modalImg) {
        modalImg.src = src;
        modalImg.alt = alt;
    }
    overlay.style.display = 'flex';
};

function closeImageModal() {
    const overlay = document.getElementById('imageModalOverlay');
    if (overlay) overlay.style.display = 'none';
}

window.updateQty = function (delta) {
    const input = document.getElementById('orderQty');
    let val = parseInt(input.value) + delta;
    if (val < 1) val = 1;
    if (window.currentProduct && val > window.currentProduct.quantity) val = window.currentProduct.quantity;
    input.value = val;
};

window.addToCart = function () {
    const qty = parseInt(document.getElementById('orderQty').value);
    addToCartLogic(window.currentProduct, qty);
    AgriAidAuth.showAlert('success', 'Added to Cart', `${qty} ${window.currentProduct.unit} of ${window.currentProduct.name} added.`);
    updateCartBadge();
};

window.chatFarmer = function () {
    alert('Chat feature starting...');
    window.location.href = 'buyer-messages.html?with=' + window.currentProduct.farmerId;
};

// Internal Cart Logic
async function addToCartLogic(product, qty) {
    if (!product || qty <= 0) return;

    try {
        await AgriAidAPI.addToCart({ productId: product.id, quantity: qty });
        updateCartBadge();
        AgriAidAuth.showAlert('success', 'Added to Cart', `${qty} ${product.unit} of ${product.name} added to your cart.`);
    } catch (error) {
        console.error('Error adding to cart:', error);
        AgriAidAuth.showAlert('error', 'Failed to Add', 'Could not add item to cart. Please try again.');
    }
}


// ---------------------------
// Cart Logic
// ---------------------------
window.loadCartPage = async function () {
    const user = AgriAidAuth.requireAuth(['buyer']);
    if (!user) return;
    updateCartBadge();
    await renderCartItems();
};

window.renderCartItems = async function () {
    try {
        const response = await AgriAidAPI.getCart();
        const cart = normalizeCartResponse(response);
        const container = document.getElementById('cartItems');
        const summarySubtotal = document.getElementById('summarySubtotal');
        const summaryTotal = document.getElementById('summaryTotal');

        if (cart.length === 0) {
            container.innerHTML = '<div class="p-8 text-center text-secondary">Your cart is empty. <a href="buyer-browse.html" class="text-primary">Go Shopping</a></div>';
            summarySubtotal.textContent = '₱0.00';
            summaryTotal.textContent = '₱0.00';
            return;
        }

        let total = 0;

        container.innerHTML = cart.map((item) => {
            const itemTotal = item.price * item.quantity;
            total += itemTotal;
            return `
                <div class="flex flex-between items-center p-4 border-b last:border-0">
                    <div class="flex items-center gap-4">
                        <div class="bg-gray-100 rounded w-16 h-16 flex flex-center">${item.image ? `<img src="${item.image}" class="w-full h-full object-cover rounded">` : '🌾'}</div>
                        <div>
                            <h4 class="font-bold">${item.name}</h4>
                            <div class="text-sm text-secondary">Sold by: ${item.farmerName}</div>
                            <div class="text-xs text-secondary">Unit: ${AgriAidUtils.formatPrice(item.price)}</div>
                        </div>
                    </div>
                    <div class="flex items-center gap-6">
                        <div class="flex items-center border rounded">
                             <button class="px-3 py-1 hover:bg-gray-100" onclick="updateCartQty('${item.id}', -1)">−</button>
                             <input type="number" class="px-2 w-12 text-center border-x py-1" value="${item.quantity}" min="1" max="${item.maxQuantity || 999}" onchange="setCartQty('${item.id}', this.value)">
                             <button class="px-3 py-1 hover:bg-gray-100" onclick="updateCartQty('${item.id}', 1)">+</button>
                        </div>
                        <div class="font-bold w-24 text-right">${AgriAidUtils.formatPrice(itemTotal)}</div>
                        <button class="text-error hover:text-error-dark" onclick="removeCartItem('${item.id}')">×</button>
                    </div>
                </div>
            `;
        }).join('');

        summarySubtotal.textContent = AgriAidUtils.formatPrice(total);
        summaryTotal.textContent = AgriAidUtils.formatPrice(total); // + Delivery fee logic later
    } catch (error) {
        console.error('Error rendering cart:', error);
        const container = document.getElementById('cartItems');
        if (container) container.innerHTML = '<div class="p-8 text-center text-secondary">Error loading cart</div>';
    }
};

window.updateCartQty = async function (itemId, delta) {
    try {
        const response = await AgriAidAPI.getCart();
        const cart = normalizeCartResponse(response);
        const item = cart.find(item => item.id === itemId);
        if (!item) return;

        const newQuantity = item.quantity + delta;
        if (newQuantity <= 0) {
            await AgriAidAPI.removeFromCart(itemId);
        } else {
            await AgriAidAPI.updateCartItem(itemId, { quantity: newQuantity });
        }

        updateCartBadge();
        await renderCartItems();
    } catch (error) {
        console.error('Error updating cart quantity:', error);
    }
};

window.removeCartItem = async function (itemId) {
    try {
        await AgriAidAPI.removeFromCart(itemId);
        updateCartBadge();
        await renderCartItems();
    } catch (error) {
        console.error('Error removing cart item:', error);
    }
};

// Address Required Modal
function showAddressRequiredModal() {
    // Create modal overlay
    const modal = document.createElement('div');
    modal.className = 'alert-modal-overlay';
    modal.innerHTML = `
        <div class="alert-modal-card">
            <div class="alert-modal-content">
                <div class="flex items-center gap-3 mb-4">
                    <div class="w-12 h-12 bg-warning/10 rounded-full flex items-center justify-center border border-warning">
                        <i class="ri-map-pin-line text-warning text-xl"></i>
                    </div>
                    <div>
                        <h3>Delivery Address Required</h3>
                        <p class="text-sm text-secondary">Complete your profile to place orders</p>
                    </div>
                </div>
                
                <div class="mb-6">
                    <p class="text-sm text-secondary leading-relaxed">
                        Farmers need your delivery address to successfully deliver your orders. Please add your complete delivery address in your profile before proceeding with checkout.
                    </p>
                </div>
                
                <div class="alert-modal-btns">
                    <button onclick="this.closest('.alert-modal-overlay').remove()" class="btn btn-outline btn-block">
                        Cancel
                    </button>
                    <button onclick="window.location.href='buyer-profile.html'" class="btn btn-primary btn-block">
                        <i class="ri-user-settings-line mr-2"></i>
                        Update Profile
                    </button>
                </div>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Close modal when clicking outside
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

window.checkout = async function () {
    try {
        const response = await AgriAidAPI.getCart();
        const cart = normalizeCartResponse(response);
        if (cart.length === 0) {
            AgriAidAuth.showAlert('info', 'Cart Empty', 'There are no items in your cart.');
            return;
        }

        const currentUser = await AgriAidAuth.getCurrentUser();
        if (!currentUser) {
            AgriAidAuth.showAlert('error', 'Not Authenticated', 'Please sign in to checkout.');
            window.location.href = 'auth.html?mode=login';
            return;
        }

        const deliveryAddress = (currentUser.profile && currentUser.profile.address) || currentUser.address || '';
        const buyerPhone = (currentUser.profile && currentUser.profile.phone) || currentUser.phone || '';

        // Check if user has delivery address
        if (!deliveryAddress.trim()) {
            showAddressRequiredModal();
            return;
        }

        // Fetch listings from API for stock check
        const listingsResponse = await AgriAidAPI.getListings({ status: 'active', available: true });
        const listings = listingsResponse.data || [];

        // Check stock availability before placing order
        for (const item of cart) {
            const listing = listings.find(l => l.id === item.productId);
            if (!listing || !listing.available || listing.quantity < item.quantity) {
                AgriAidAuth.showAlert('error', 'Stock Error', `Item ${item.name} is no longer available in the requested quantity.`);
                return;
            }
        }

        if (!confirm('Proceed to place order? This will act as Cash on Delivery for now.')) return;

        // Group by farmer to create separate orders
        const ordersByFarmer = {};
        cart.forEach(item => {
            if (!ordersByFarmer[item.farmerId]) ordersByFarmer[item.farmerId] = [];
            ordersByFarmer[item.farmerId].push(item);
        });

        // Create orders and save to localStorage
        const orders = AgriAidUtils.getLocalData('agriaid_orders', []);
        
        for (const farmerId of Object.keys(ordersByFarmer)) {
            const items = ordersByFarmer[farmerId];
            const total = items.reduce((sum, i) => sum + (i.price * i.quantity), 0);
            const farmerName = items[0].farmerName;

            const orderData = {
                id: 'order_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
                buyerId: currentUser.id,
                buyerName: currentUser.name,
                buyerPhone: buyerPhone,
                deliveryAddress: deliveryAddress,
                farmerId: farmerId,
                farmerName: farmerName,
                items: items.map(i => ({
                    listingId: i.productId,
                    name: i.name,
                    quantity: i.quantity,
                    price: i.price,
                    unit: i.unit
                })),
                total: total,
                status: 'pending',
                paymentMethod: 'COD',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            // Save to localStorage
            orders.push(orderData);
            
            // Also try API if available
            try {
                await AgriAidAPI.createOrder(orderData);
            } catch (e) {
                console.log('Note: API create failed, but order saved to localStorage:', e);
            }
        }
        
        // Update localStorage
        AgriAidUtils.setLocalData('agriaid_orders', orders);

        // Clear cart
        try {
            await AgriAidAPI.clearCart();
        } catch (e) {
            console.log('Note: API clear cart failed');
        }

        updateCartBadge();

        AgriAidAuth.showAlert('success', 'Order Placed', 'Your orders have been sent to the farmers!');
        setTimeout(() => {
            window.location.href = 'buyer-orders.html';
        }, 1200);
    } catch (error) {
        console.error('Error during checkout:', error);
        AgriAidAuth.showAlert('error', 'Checkout Failed', error?.message || 'An error occurred during checkout. Please try again.');
    }
};


// ---------------------------
// Buyer Orders Logic
// ---------------------------
window.loadBuyerOrders = function () {
    updateCartBadge();
    const currentUser = AgriAidAuth.requireAuth(['buyer']);
    if (!currentUser) return;
    const orders = AgriAidUtils.getLocalData('agriaid_orders', []);
    const myOrders = orders.filter(o => o.buyerId === currentUser.id);
    myOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const container = document.getElementById('buyerOrdersContainer');

    if (myOrders.length === 0) {
        container.innerHTML = '<p class="text-center text-secondary p-8">You have no past orders.</p>';
        return;
    }

    const statusBadges = {
        'pending': 'badge-warning',
        'processing': 'badge-info',
        'completed': 'badge-success',
        'cancelled': 'badge-error'
    };

    container.innerHTML = myOrders.map(o => `
        <div class="card mb-4">
            <div class="card-header flex flex-between">
                <div>
                     <h3 class="font-bold">Order #${o.id}</h3>
                     <span class="text-sm text-secondary">From: ${o.farmerName} • ${AgriAidUtils.formatDate(o.createdAt)}</span>
                </div>
                <div>
                    <span class="badge ${statusBadges[o.status] || 'badge-secondary'}">${AgriAidUtils.capitalize(o.status)}</span>
                </div>
            </div>
            <div class="card-body">
                <div class="mb-2">
                    ${o.items.map(i => `
                        <div class="flex flex-between text-sm py-1">
                            <span>${i.quantity}x ${i.name}</span>
                            <span>${AgriAidUtils.formatPrice(i.price * i.quantity)}</span>
                        </div>
                    `).join('')}
                </div>
                <div class="border-t pt-2 mt-2 flex flex-between font-bold">
                    <span>Total</span>
                    <span class="text-primary">${AgriAidUtils.formatPrice(o.total)}</span>
                </div>
                
                <div class="mt-3 p-3 bg-surface-hover rounded-lg">
                    <h4 class="text-sm font-bold text-secondary mb-1">Delivery Address</h4>
                    <p class="text-sm text-tertiary">${o.deliveryAddress || 'Not provided'}</p>
                </div>
                
                <div class="mt-4 flex justify-end gap-2">
                    ${['processing', 'completed'].includes(o.status) ?
            `<button class="btn btn-sm btn-ghost text-error" onclick="openComplaintModal('${o.id}', '${o.farmerName}')">Report Issue</button>` : ''}
                    
                    ${o.status === 'completed' ?
            `<button class="btn btn-sm btn-outline" onclick="window.location.href='buyer-review.html?orderId=${o.id}'">Write Review</button>` : ''}
                </div>
            </div>
        </div>
    `).join('');
};

window.submitOrderReview = async function (orderId, rating, comment) {
    console.log('=== Review Submission Started ===');
    console.log('Order ID:', orderId);
    console.log('Rating:', rating);
    console.log('Comment:', comment);
    
    const user = await AgriAidAuth.getCurrentUser();
    console.log('Current buyer user:', user);
    
    if (!user) {
        AgriAidAuth.showAlert('error', 'Error', 'User not authenticated.');
        return;
    }
    
    const reviews = AgriAidUtils.getLocalData('agriaid_reviews', []);
    const orders = AgriAidUtils.getLocalData('agriaid_orders', []);
    console.log('All orders in localStorage:', orders);
    
    const order = orders.find(o => o.id === orderId);
    console.log('Found order:', order);

    if (!order) {
        AgriAidAuth.showAlert('error', 'Error', 'Order not found.');
        return;
    }

    const newReview = {
        id: 'rev_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        orderId: orderId,
        farmerId: order.farmerId,
        farmerName: order.farmerName,
        buyerId: user.id,
        buyerName: user.name,
        rating: parseInt(rating),
        comment: comment,
        createdAt: new Date().toISOString()
    };

    console.log('New review to save:', newReview);
    
    reviews.push(newReview);
    AgriAidUtils.setLocalData('agriaid_reviews', reviews);
    
    console.log('All reviews after save:', reviews);
    console.log('=== Review Submission Complete ===');

    AgriAidAuth.showAlert('success', 'Review Submitted', 'Thank you for your feedback!');
    setTimeout(() => {
        window.location.href = 'buyer-orders.html';
    }, 1500);
};

window.openComplaintModal = function (orderId, farmerName) {
    let modal = document.getElementById('complaintModal');
    if (!modal) {
        // Create modal dynamically if it doesn't exist
        modal = document.createElement('div');
        modal.id = 'complaintModal';
        modal.className = 'modal-backdrop';
        modal.style.display = 'none';
        modal.innerHTML = `
            <div class="modal animate-scale-in">
                <div class="modal-header">
                    <h3 class="font-bold text-lg">Report Issue</h3>
                    <button class="btn-icon" onclick="document.getElementById('complaintModal').style.display='none'">✕</button>
                </div>
                <div class="modal-body">
                    <p class="text-sm text-secondary mb-4">Reporting issue for Order <span id="complaintOrderId" class="font-bold"></span> from <span id="complaintFarmerName"></span>.</p>
                    <div class="mb-4">
                        <label class="form-label">Issue Type</label>
                        <select id="complaintType" class="form-select">
                            <option value="delivery_delay">Delivery Delay</option>
                            <option value="wrong_item">Wrong Item Received</option>
                            <option value="poor_quality">Poor Quality</option>
                            <option value="other">Other</option>
                        </select>
                    </div>
                    <div class="mb-4">
                        <label class="form-label">Description</label>
                        <textarea id="complaintDesc" class="form-input" rows="3" placeholder="Describe the issue..."></textarea>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-ghost" onclick="document.getElementById('complaintModal').style.display='none'">Cancel</button>
                    <button class="btn btn-error" onclick="submitComplaint()">Submit Report</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    // Set values
    document.getElementById('complaintOrderId').textContent = orderId;
    document.getElementById('complaintFarmerName').textContent = farmerName;
    document.getElementById('complaintModal').dataset.orderId = orderId;

    modal.style.display = 'flex';
};

window.submitComplaint = function () {
    const modal = document.getElementById('complaintModal');
    const orderId = modal.dataset.orderId;
    const type = document.getElementById('complaintType').value;
    const desc = document.getElementById('complaintDesc').value;

    if (!desc) {
        alert('Please describe the issue.');
        return;
    }

    const complaints = AgriAidUtils.getLocalData('agriaid_complaints', []);
    const orders = AgriAidUtils.getLocalData('agriaid_orders', []);
    const user = AgriAidAuth.getCurrentUser();

    // Find associated order to get farmer details
    const order = orders.find(o => o.id === orderId);
    const farmerId = order ? order.farmerId : 'unknown';
    const farmerName = order ? order.farmerName : 'Unknown Farmer';

    const newComplaint = {
        id: 'comp_' + Date.now(),
        orderId: orderId,
        buyerId: user.id,
        buyerName: user.name,
        farmerId: farmerId,
        farmerName: farmerName,
        type: type,
        subject: type.replace('_', ' ').toUpperCase(), // For Admin Table compatibility
        description: desc,
        status: 'pending', // pending, resolved
        createdAt: new Date().toISOString()
    };

    complaints.push(newComplaint);
    AgriAidUtils.setLocalData('agriaid_complaints', complaints);

    modal.style.display = 'none';
    AgriAidAuth.showAlert('success', 'Report Submitted', 'We will review your complaint shortly.');
};
// ---------------------------
// Messaging Logic
// ---------------------------
window.loadBuyerMessages = function () {
    const user = AgriAidAuth.requireAuth(['buyer']);
    if (!user) return;

    const urlParams = new URLSearchParams(window.location.search);
    const withFarmerId = urlParams.get('with');

    const contactList = document.getElementById('contactList');
    const orders = AgriAidUtils.getLocalData('agriaid_orders', []);
    const myFarmers = AgriAidUtils.unique(orders.filter(o => o.buyerId === user.id), 'farmerId');

    if (myFarmers.length === 0 && !withFarmerId) {
        if (contactList) contactList.innerHTML = '<p class="text-secondary p-4 text-center">No active chats.</p>';
        return;
    }

    if (contactList) {
        contactList.innerHTML = myFarmers.map(f => `
            <div class="p-4 border-b hover:bg-gray-50 cursor-pointer ${withFarmerId === f.farmerId ? 'bg-primary-light' : ''}" onclick="loadBuyerChatWith('${f.farmerId}', '${f.farmerName}')">
                <div class="font-bold">${f.farmerName}</div>
                <div class="text-xs text-secondary">Farmer</div>
            </div>
        `).join('');
    }

    if (withFarmerId) {
        const listings = AgriAidUtils.getLocalData('agriaid_listings', []);
        const farmer = listings.find(l => l.farmerId === withFarmerId);
        loadBuyerChatWith(withFarmerId, farmer ? farmer.farmerName : 'Farmer');
    }
};

window.loadBuyerChatWith = function (id, name) {
    const display = document.getElementById('messageDisplay');
    if (!display) return;

    // Use inline styles to guarantee layout works regardless of utility classes
    display.innerHTML = `
        <div style="display: flex; flex-direction: column; height: 100%;">
            <div class="p-4 border-b font-bold bg-gray-50 flex flex-between" style="flex-shrink: 0;">
                <span>Chat with ${name}</span>
                <span class="badge badge-success badge-sm">Online</span>
            </div>
            <div id="chatBubbles" style="flex: 1; padding: 1rem; overflow-y: auto; background: #f8fafc;">
                <!-- Messages will be rendered here -->
            </div>
            <div class="p-4 border-t bg-white" style="flex-shrink: 0; display: flex; gap: 0.5rem;">
                <input type="text" id="messageInput" class="form-input" style="flex: 1;" placeholder="Type a message...">
                <button class="btn btn-primary px-6" onclick="sendBuyerMessage('${id}')">Send</button>
            </div>
        </div>
    `;

    renderBuyerChatBubbles(id);

    // Enter key listener
    const input = document.getElementById('messageInput');
    if (input) {
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') sendBuyerMessage(id);
        });
    }
    
    // Auto-refresh messages every 2 seconds
    if (window.buyerChatInterval) clearInterval(window.buyerChatInterval);
    window.buyerChatInterval = setInterval(() => renderBuyerChatBubbles(id), 2000);
};

window.renderBuyerChatBubbles = async function (contactId) {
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
        container.innerHTML = '<div class="text-center p-8 text-secondary">No messages yet. Start the conversation!</div>';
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
                    <div class="text-[10px] text-tertiary mt-1 ${isSent ? 'text-right' : ''}">${AgriAidUtils.formatTime(m.timestamp)}</div>
                </div>
            </div>
        `;
    }).join('');

    // Scroll to bottom
    container.scrollTop = container.scrollHeight;
};

window.sendBuyerMessage = async function (receiverId) {
    const input = document.getElementById('messageInput');
    const content = input.value.trim();
    if (!content) return;

    const user = await AgriAidAuth.getCurrentUser();
    if (!user) {
        console.error('No user logged in');
        return;
    }
    
    console.log('Sending message from buyer:', user.id, 'to:', receiverId, 'content:', content);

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
            await renderBuyerChatBubbles(receiverId);
        } else {
            throw new Error('Invalid response');
        }
    } catch (error) {
        console.error('API send failed, error:', error);
        // Fallback to localStorage if API fails
        console.log('Using localStorage fallback');
        const messages = AgriAidUtils.getLocalData('agriaid_messages', []);
        const listings = AgriAidUtils.getLocalData('agriaid_listings', []);
        const farmer = listings.find(l => l.farmerId === receiverId);

        const newMsg = {
            id: 'msg_' + Date.now(),
            senderId: user.id,
            senderName: user.name,
            receiverId: receiverId,
            receiverName: farmer ? farmer.farmerName : 'Farmer',
            content: content,
            timestamp: new Date().toISOString(),
            read: false
        };

        console.log('Created local message:', newMsg);
        messages.push(newMsg);
        AgriAidUtils.setLocalData('agriaid_messages', messages);
        input.value = '';

        await renderBuyerChatBubbles(receiverId);
    }
};

// ---------------------------
// Mobile Menu Logic
// ---------------------------
window.toggleMobileMenu = function () {
    const menu = document.getElementById('navbarMenu');
    if (menu) {
        menu.classList.toggle('active');
    }
};
