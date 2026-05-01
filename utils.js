// ===========================
// AgriAid Utility Functions
// ===========================

// Date & Time Formatting
// ===========================

function formatDate(dateString, format = 'MMM DD, YYYY') {
    const date = new Date(dateString);

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthsFull = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    const day = date.getDate();
    const month = date.getMonth();
    const year = date.getFullYear();

    switch (format) {
        case 'MMM DD, YYYY':
            return `${months[month]} ${day}, ${year}`;
        case 'MMMM DD, YYYY':
            return `${monthsFull[month]} ${day}, ${year}`;
        case 'DD/MM/YYYY':
            return `${String(day).padStart(2, '0')}/${String(month + 1).padStart(2, '0')}/${year}`;
        case 'YYYY-MM-DD':
            return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        default:
            return date.toLocaleDateString();
    }
}

function formatTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function formatDateTime(dateString) {
    return `${formatDate(dateString)} ${formatTime(dateString)}`;
}

function getTimeAgo(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);

    const intervals = {
        year: 31536000,
        month: 2592000,
        week: 604800,
        day: 86400,
        hour: 3600,
        minute: 60
    };

    for (const [unit, secondsInUnit] of Object.entries(intervals)) {
        const interval = Math.floor(seconds / secondsInUnit);
        if (interval >= 1) {
            return `${interval} ${unit}${interval > 1 ? 's' : ''} ago`;
        }
    }

    return 'Just now';
}

// Price & Currency Formatting
// ===========================

function formatPrice(amount, currency = '₱') {
    const number = parseFloat(amount);
    if (isNaN(number)) return `${currency}0.00`;
    return `${currency}${number.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function parsePrice(priceString) {
    return parseFloat(priceString.replace(/[^0-9.-]+/g, '')) || 0;
}

// Input Validation
// ===========================

function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

function validatePhone(phone) {
    const re = /^[\d\s\-\+\(\)]+$/;
    return phone.length >= 10 && re.test(phone);
}

function validateRequired(value) {
    return value && value.toString().trim().length > 0;
}

function validateNumber(value, min = -Infinity, max = Infinity) {
    const num = parseFloat(value);
    return !isNaN(num) && num >= min && num <= max;
}

function validateLength(value, minLength, maxLength) {
    const length = value.toString().trim().length;
    return length >= minLength && length <= maxLength;
}

// Image Upload & Handling
// ===========================

function handleImageUpload(file, maxSizeKB = 5000) {
    return new Promise((resolve, reject) => {
        if (!file) {
            reject('No file provided');
            return;
        }

        if (!file.type.startsWith('image/')) {
            reject('File must be an image');
            return;
        }

        if (file.size > maxSizeKB * 1024) {
            reject(`Image must be less than ${maxSizeKB}KB`);
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = () => reject('Error reading file');
        reader.readAsDataURL(file);
    });
}

function getImagePreview(base64Image, defaultImage = '') {
    return base64Image || defaultImage || 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect fill="%23e5e7eb" width="200" height="200"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="16" fill="%239ca3af">No Image</text></svg>';
}

// Search & Filter Helpers
// ===========================

function searchInObject(obj, query) {
    const searchTerm = query.toLowerCase();
    return Object.values(obj).some(value => {
        if (typeof value === 'string') {
            return value.toLowerCase().includes(searchTerm);
        }
        if (typeof value === 'object' && value !== null) {
            return searchInObject(value, query);
        }
        return false;
    });
}

function filterArray(array, filters) {
    return array.filter(item => {
        return Object.entries(filters).every(([key, value]) => {
            if (!value || value === 'all') return true;
            if (Array.isArray(value)) {
                return value.includes(item[key]);
            }
            return item[key] === value;
        });
    });
}

function sortArray(array, field, order = 'asc') {
    return [...array].sort((a, b) => {
        let aVal = a[field];
        let bVal = b[field];

        // Handle nested fields (e.g., 'user.name')
        if (field.includes('.')) {
            const fields = field.split('.');
            aVal = fields.reduce((obj, f) => obj?.[f], a);
            bVal = fields.reduce((obj, f) => obj?.[f], b);
        }

        // Handle dates
        if (aVal instanceof Date || typeof aVal === 'string' && !isNaN(Date.parse(aVal))) {
            aVal = new Date(aVal);
            bVal = new Date(bVal);
        }

        if (aVal < bVal) return order === 'asc' ? -1 : 1;
        if (aVal > bVal) return order === 'asc' ? 1 : -1;
        return 0;
    });
}

// LocalStorage Helpers
// ===========================

function getLocalData(key, defaultValue = null) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : defaultValue;
    } catch (error) {
        console.error('Error reading from localStorage:', error);
        return defaultValue;
    }
}

function setLocalData(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        console.error('Error writing to localStorage:', error);
        return false;
    }
}

function removeLocalData(key) {
    try {
        localStorage.removeItem(key);
        return true;
    } catch (error) {
        console.error('Error removing from localStorage:', error);
        return false;
    }
}

// String Helpers
// ===========================

function truncate(str, maxLength, suffix = '...') {
    if (str.length <= maxLength) return str;
    return str.substr(0, maxLength - suffix.length) + suffix;
}

function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

function titleCase(str) {
    return str.split(' ').map(word => capitalize(word)).join(' ');
}

function slugify(str) {
    return str
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .trim();
}

// Number Helpers
// ===========================

function randomNumber(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function percentage(value, total) {
    if (total === 0) return 0;
    return (value / total) * 100;
}

// Array Helpers
// ===========================

function chunk(array, size) {
    const chunks = [];
    for (let i = 0; i < array.length; i += size) {
        chunks.push(array.slice(i, i + size));
    }
    return chunks;
}

function unique(array, key = null) {
    if (!key) {
        return [...new Set(array)];
    }
    const seen = new Set();
    return array.filter(item => {
        const value = item[key];
        if (seen.has(value)) return false;
        seen.add(value);
        return true;
    });
}

function groupBy(array, key) {
    return array.reduce((groups, item) => {
        const group = item[key];
        groups[group] = groups[group] || [];
        groups[group].push(item);
        return groups;
    }, {});
}

// DOM Helpers
// ===========================

function createElement(tag, className = '', innerHTML = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (innerHTML) element.innerHTML = innerHTML;
    return element;
}

function showElement(element, display = 'block') {
    if (typeof element === 'string') {
        element = document.querySelector(element);
    }
    if (element) element.style.display = display;
}

function hideElement(element) {
    if (typeof element === 'string') {
        element = document.querySelector(element);
    }
    if (element) element.style.display = 'none';
}

function toggleElement(element) {
    if (typeof element === 'string') {
        element = document.querySelector(element);
    }
    if (element) {
        element.style.display = element.style.display === 'none' ? 'block' : 'none';
    }
}

// Safe DOM helpers
function getById(id) {
    return document.getElementById(id);
}

function onId(id, event, handler) {
    const el = getById(id);
    if (el && typeof handler === 'function') el.addEventListener(event, handler);
}

function safeSetText(id, text) {
    const el = getById(id);
    if (el) el.textContent = text;
}

function safeSetValue(id, value) {
    const el = getById(id);
    if (el) el.value = value;
}

// Global error handling (simple)
window.addEventListener('error', (e) => {
    console.error('Unhandled error:', e.error || e.message || e);
});

window.addEventListener('unhandledrejection', (e) => {
    console.error('Unhandled promise rejection:', e.reason || e);
});

// Sidebar active-link management and visibility guard
document.addEventListener('DOMContentLoaded', () => {
    const sidebarLinks = document.querySelectorAll('.sidebar-nav-link');
    if (sidebarLinks.length === 0) return;

    // Ensure all sidebar items are visible (protect against accidental inline hiding)
    document.querySelectorAll('.sidebar-nav-item').forEach(item => {
        item.style.display = item.style.display || '';
    });

    // Set active based on current page
    const currentPath = window.location.pathname.split('/').pop();
    if (currentPath) {
        const match = Array.from(sidebarLinks).find(a => a.getAttribute('href') && a.getAttribute('href').endsWith(currentPath));
        if (match) {
            sidebarLinks.forEach(l => l.classList.remove('active'));
            match.classList.add('active');
        }
    }

    // On click, make the clicked link active and keep others visible
    sidebarLinks.forEach(link => {
        link.addEventListener('click', () => {
            sidebarLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            document.querySelectorAll('.sidebar-nav-item').forEach(item => item.style.display = 'block');
        });
    });
});

// Loading & Modal Helpers
// ===========================

function showLoading(message = 'Loading...') {
    const existing = document.getElementById('globalLoading');
    if (existing) return;

    const loading = createElement('div', 'modal active', `
    <div class="modal-backdrop"></div>
    <div class="modal-content" style="max-width: 300px; text-align: center;">
      <div class="spinner" style="margin: 0 auto;"></div>
      <p style="margin-top: var(--space-4); color: var(--text-secondary);">${message}</p>
    </div>
  `);
    loading.id = 'globalLoading';
    document.body.appendChild(loading);
}

function hideLoading() {
    const loading = document.getElementById('globalLoading');
    if (loading) loading.remove();
}

function confirmDialog(message, callback) {
    const confirmed = confirm(message);
    if (confirmed && typeof callback === 'function') {
        callback();
    }
    return confirmed;
}

// Export utilities
window.AgriAidUtils = {
    // Date & Time
    formatDate,
    formatTime,
    formatDateTime,
    getTimeAgo,

    // Price & Currency
    formatPrice,
    parsePrice,

    // Validation
    validateEmail,
    validatePhone,
    validateRequired,
    validateNumber,
    validateLength,

    // Images
    handleImageUpload,
    getImagePreview,

    // Search & Filter
    searchInObject,
    filterArray,
    sortArray,

    // LocalStorage
    getLocalData,
    setLocalData,
    removeLocalData,

    // Strings
    truncate,
    capitalize,
    titleCase,
    slugify,

    // Numbers
    randomNumber,
    clamp,
    percentage,

    // Arrays
    chunk,
    unique,
    groupBy,

    // DOM
    createElement,
    showElement,
    hideElement,
    toggleElement,
    getById,
    onId,
    safeSetText,
    safeSetValue,

    // Loading & Modals
    showLoading,
    hideLoading,
    confirmDialog
};
