// ===========================
// AgriAid API Client
// ===========================

const AgriAidAPI = {
    baseURL: 'http://localhost:3000/api',

    normalizeListingImages(images) {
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
    },

    // Authentication
    async login(email, password, remember = false) {
        const response = await fetch(`${this.baseURL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, remember })
        });
        return this.handleResponse(response);
    },

    async register(userData) {
        const response = await fetch(`${this.baseURL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(userData)
        });
        return this.handleResponse(response);
    },

    async logout() {
        const token = this.getToken();
        if (!token) {
            return { success: true, message: 'Logout not required' };
        }

        const response = await fetch(`${this.baseURL}/auth/logout`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        return this.handleResponse(response);
    },

    async getCurrentUser() {
        const token = this.getToken();
        if (!token) {
            return { success: true, user: null };
        }

        const response = await fetch(`${this.baseURL}/auth/me`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        return this.handleResponse(response);
    },

    // Users
    async getUsers() {
        const response = await fetch(`${this.baseURL}/users`, {
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        return this.handleResponse(response);
    },

    async getUser(id) {
        const response = await fetch(`${this.baseURL}/users/${id}`, {
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        return this.handleResponse(response);
    },

    async createUser(userData) {
        const response = await fetch(`${this.baseURL}/users`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(userData)
        });
        return this.handleResponse(response);
    },

    async inviteMAO(inviteData) {
        const response = await fetch(`${this.baseURL}/users/invite-mao`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(inviteData)
        });
        return this.handleResponse(response);
    },

    async verifyMAOCode(data) {
        const response = await fetch(`${this.baseURL}/users/verify-code`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        return this.handleResponse(response);
    },

    async updateUser(id, userData) {
        const response = await fetch(`${this.baseURL}/users/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(userData)
        });
        return this.handleResponse(response);
    },

    async deleteUser(id) {
        try {
            const response = await fetch(`${this.baseURL}/users/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${this.getToken()}` }
            });
            return this.handleResponse(response);
        } catch (err) {
            // Fallback: try POST /users/:id/delete for clients where DELETE may fail
            try {
                const fallback = await fetch(`${this.baseURL}/users/${id}/delete`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${this.getToken()}` }
                });
                return this.handleResponse(fallback);
            } catch (err2) {
                throw err;
            }
        }
    },

    async verifyUser(id) {
        const response = await fetch(`${this.baseURL}/users/${id}/verify`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify({ verified: true })
        });
        return this.handleResponse(response);
    },

    // Listings
    async getListings(filters = {}) {
        const queryString = new URLSearchParams(filters).toString();
        const response = await fetch(`${this.baseURL}/listings?${queryString}`, {
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        const result = await this.handleResponse(response);
        const rawListings = Array.isArray(result)
            ? result
            : (Array.isArray(result.data) ? result.data : (result.listings || []));
        const normalizedListings = rawListings.map(listing => ({
            ...listing,
            images: this.normalizeListingImages(listing.images)
        }));
        return {
            success: true,
            data: normalizedListings,
            listings: normalizedListings
        };
    },

    async getListing(id) {
        const response = await fetch(`${this.baseURL}/listings/${id}`, {
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        const result = await this.handleResponse(response);
        const listing = result.listing || result;
        if (listing && listing.images) {
            listing.images = this.normalizeListingImages(listing.images);
        }
        return {
            ...result,
            listing,
            images: listing.images
        };
    },

    async createListing(listingData) {
        const response = await fetch(`${this.baseURL}/listings`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(listingData)
        });
        return this.handleResponse(response);
    },

    async updateListing(id, listingData) {
        const response = await fetch(`${this.baseURL}/listings/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(listingData)
        });
        return this.handleResponse(response);
    },

    async deleteListing(id) {
        const response = await fetch(`${this.baseURL}/listings/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        return this.handleResponse(response);
    },

    // Orders
    async getOrders(filters = {}) {
        const queryString = new URLSearchParams(filters).toString();
        const response = await fetch(`${this.baseURL}/orders?${queryString}`, {
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        const result = await this.handleResponse(response);
        return {
            ...result,
            orders: Array.isArray(result.data) ? result.data : (result.orders || [])
        };
    },

    async getOrder(id) {
        const response = await fetch(`${this.baseURL}/orders/${id}`, {
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        return this.handleResponse(response);
    },

    async createOrder(orderData) {
        const response = await fetch(`${this.baseURL}/orders`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(orderData)
        });
        return this.handleResponse(response);
    },

    async updateOrder(id, orderData) {
        const response = await fetch(`${this.baseURL}/orders/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(orderData)
        });
        return this.handleResponse(response);
    },

    async updateOrderStatus(id, status) {
        const response = await fetch(`${this.baseURL}/orders/${id}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify({ status })
        });
        return this.handleResponse(response);
    },

    // Messages
    async getMessages(filters = {}) {
        const queryString = new URLSearchParams(filters).toString();
        const response = await fetch(`${this.baseURL}/messages?${queryString}`, {
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        return this.handleResponse(response);
    },

    async sendMessage(messageData) {
        const response = await fetch(`${this.baseURL}/messages`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(messageData)
        });
        return this.handleResponse(response);
    },

    async markMessageAsRead(id) {
        const response = await fetch(`${this.baseURL}/messages/${id}/read`, {
            method: 'PUT',
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        return this.handleResponse(response);
    },

    async updateProfile(profileData) {
        const response = await fetch(`${this.baseURL}/auth/profile`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(profileData)
        });
        return this.handleResponse(response);
    },

    // Announcements
    async getAnnouncements(filters = {}) {
        const queryString = new URLSearchParams(filters).toString();
        const response = await fetch(`${this.baseURL}/announcements?${queryString}`, {
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        const result = await this.handleResponse(response);
        return {
            ...result,
            announcements: Array.isArray(result.data) ? result.data : (result.announcements || [])
        };
    },

    async createAnnouncement(announcementData) {
        const response = await fetch(`${this.baseURL}/announcements`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(announcementData)
        });
        return this.handleResponse(response);
    },

    async updateAnnouncement(id, announcementData) {
        const response = await fetch(`${this.baseURL}/announcements/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(announcementData)
        });
        return this.handleResponse(response);
    },

    async deleteAnnouncement(id) {
        const response = await fetch(`${this.baseURL}/announcements/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        return this.handleResponse(response);
    },

    // Reviews
    async getReviews(filters = {}) {
        const queryString = new URLSearchParams(filters).toString();
        const response = await fetch(`${this.baseURL}/reviews?${queryString}`, {
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        const result = await this.handleResponse(response);
        return {
            ...result,
            reviews: Array.isArray(result.data) ? result.data : (result.reviews || [])
        };
    },

    async createReview(reviewData) {
        const response = await fetch(`${this.baseURL}/reviews`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(reviewData)
        });
        return this.handleResponse(response);
    },

    // Complaints
    async getComplaints(filters = {}) {
        const queryString = new URLSearchParams(filters).toString();
        const response = await fetch(`${this.baseURL}/complaints?${queryString}`, {
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        return this.handleResponse(response);
    },

    async createComplaint(complaintData) {
        const response = await fetch(`${this.baseURL}/complaints`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(complaintData)
        });
        return this.handleResponse(response);
    },

    async updateComplaint(id, complaintData) {
        const response = await fetch(`${this.baseURL}/complaints/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(complaintData)
        });
        return this.handleResponse(response);
    },

    // Cart
    async getCart() {
        const response = await fetch(`${this.baseURL}/cart`, {
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        const result = await this.handleResponse(response);
        return result.data || [];
    },

    async addToCart(cartData) {
        const response = await fetch(`${this.baseURL}/cart`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(cartData)
        });
        return this.handleResponse(response);
    },

    async updateCartItem(id, cartData) {
        const response = await fetch(`${this.baseURL}/cart/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getToken()}`
            },
            body: JSON.stringify(cartData)
        });
        return this.handleResponse(response);
    },

    async removeFromCart(id) {
        const response = await fetch(`${this.baseURL}/cart/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        return this.handleResponse(response);
    },

    async clearCart() {
        const response = await fetch(`${this.baseURL}/cart`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${this.getToken()}` }
        });
        return this.handleResponse(response);
    },

    // File Upload
    async uploadFile(file) {
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch(`${this.baseURL}/upload`, {
            method: 'POST',
            body: formData
        });
        return this.handleResponse(response);
    },

    // Utility methods
    getToken() {
        return localStorage.getItem('agriaid_token');
    },

    setToken(token) {
        localStorage.setItem('agriaid_token', token);
    },

    removeToken() {
        localStorage.removeItem('agriaid_token');
    },

    getUser() {
        try {
            return JSON.parse(localStorage.getItem('agriaid_user') || 'null');
        } catch (error) {
            return null;
        }
    },

    setUser(user) {
        if (user) {
            localStorage.setItem('agriaid_user', JSON.stringify(user));
        }
    },

    removeUser() {
        localStorage.removeItem('agriaid_user');
    },

    async handleResponse(response) {
        let data;
        try {
            data = await response.json();
        } catch (error) {
            if (!response.ok) {
                throw new Error('API request failed');
            }
            throw new Error('Failed to parse API response');
        }

        if (!response.ok) {
            if (response.status === 401 && this.getToken()) {
                this.removeToken();
            }
            const message = data.error ||
                (Array.isArray(data.errors) ? data.errors.map(err => err.msg || err.message).join(', ') : null) ||
                'API request failed';
            throw new Error(message);
        }

        if (Array.isArray(data)) {
            return {
                success: true,
                data
            };
        }

        return {
            success: true,
            ...data
        };
    },

    // Initialize API client
    init() {
        // Add request interceptor for authentication
        const originalFetch = window.fetch;
        window.fetch = function(...args) {
            const [url, options = {}] = args;

            if ((typeof url === 'string' && url.includes('/api/')) && !options.headers?.Authorization) {
                const token = AgriAidAPI.getToken();
                if (token) {
                    options.headers = {
                        ...options.headers,
                        'Authorization': `Bearer ${token}`
                    };
                }
            }

            return originalFetch(url, options);
        };
    }
};

// Initialize API client
AgriAidAPI.init();