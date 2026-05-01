// ===========================
// AgriAid Authentication System
// ===========================

// Initialize on page load
document.addEventListener('DOMContentLoaded', async () => {
  document.body.classList.add('auth-loading');
  try {
    await initializeAuth();
    setupEventListeners();
    handleURLParams();
  } finally {
    document.body.classList.remove('auth-loading');
  }
});

// Initialize authentication state
async function initializeAuth() {
  try {
    // Check if user is already logged in
    const response = await AgriAidAPI.getCurrentUser();
    const currentUser = response?.user || null;

    // If we are on the auth page and already logged in, redirect to dashboard
    // This works for both auth.html and any auth route alias.
    const pathname = window.location.pathname.toLowerCase();
    const isAuthPage = pathname.includes('auth') || pathname.includes('auth.html');

    if (currentUser && isAuthPage) {
      // Check if verified (except for admin)
      if (currentUser.role === 'admin' || currentUser.role === 'superadmin' || currentUser.verified) {
        redirectToDashboard(currentUser.role);
      } else {
        // If not verified, clear the session as they shouldn't be "logged in"
        await logout();
      }
    }
  } catch (error) {
    // Clear stale token and cached user so auth page does not bounce repeatedly
    if (AgriAidAPI.getToken()) {
      AgriAidAPI.removeToken();
      AgriAidAPI.removeUser();
    }
    console.log('User not authenticated');
  }
}

// Setup event listeners
function setupEventListeners() {
  // Tab switching
  const loginTab = document.getElementById('loginTab');
  const registerTab = document.getElementById('registerTab');
  const switchLink = document.getElementById('switchLink');

  if (loginTab) {
    loginTab.addEventListener('click', () => switchToLogin());
  }

  if (registerTab) {
    registerTab.addEventListener('click', () => switchToRegister());
  }

  if (switchLink) {
    switchLink.addEventListener('click', (e) => {
      e.preventDefault();
      const loginForm = document.getElementById('loginForm');
      if (loginForm.classList.contains('active')) {
        switchToRegister();
      } else {
        switchToLogin();
      }
    });
  }

  // Form submissions
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');

  if (loginForm) {
    loginForm.addEventListener('submit', handleLogin);
  }

  if (registerForm) {
    registerForm.addEventListener('submit', handleRegister);
  }

  // Real-time validation
  const registerPassword = document.getElementById('registerPassword');
  const confirmPassword = document.getElementById('confirmPassword');

  if (registerPassword && confirmPassword) {
    confirmPassword.addEventListener('input', () => {
      validatePasswordMatch();
    });
  }
}

// Handle URL parameters
function handleURLParams() {
  const urlParams = new URLSearchParams(window.location.search);
  const mode = urlParams.get('mode');

  if (mode === 'register') {
    switchToRegister();
  } else {
    switchToLogin();
  }
}

// Switch to login view
function switchToLogin() {
  const loginTab = document.getElementById('loginTab');
  const registerTab = document.getElementById('registerTab');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const authTitle = document.getElementById('authTitle');
  const authSubtitle = document.getElementById('authSubtitle');
  const switchText = document.getElementById('switchText');

  if (loginTab) loginTab.classList.add('active');
  if (registerTab) registerTab.classList.remove('active');
  if (loginForm) loginForm.classList.add('active');
  if (registerForm) registerForm.classList.remove('active');

  if (authTitle) authTitle.textContent = 'Welcome Back';
  if (authSubtitle) authSubtitle.textContent = 'Sign in to access your account';
  if (switchText) switchText.innerHTML = 'Don\'t have an account? <a href="#" id="switchLink" class="text-primary font-semibold">Sign up</a>';

  // Re-attach event listener to new link
  const newSwitch = document.getElementById('switchLink');
  if (newSwitch) {
    newSwitch.addEventListener('click', (e) => {
      e.preventDefault();
      switchToRegister();
    });
  }
}

// Switch to register view
function switchToRegister() {
  const loginTab = document.getElementById('loginTab');
  const registerTab = document.getElementById('registerTab');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const authTitle = document.getElementById('authTitle');
  const authSubtitle = document.getElementById('authSubtitle');
  const switchText = document.getElementById('switchText');

  if (loginTab) loginTab.classList.remove('active');
  if (registerTab) registerTab.classList.add('active');
  if (loginForm) loginForm.classList.remove('active');
  if (registerForm) registerForm.classList.add('active');

  if (authTitle) authTitle.textContent = 'Create Account';
  if (authSubtitle) authSubtitle.textContent = 'Join AgriAid today';
  if (switchText) switchText.innerHTML = 'Already have an account? <a href="#" id="switchLink" class="text-primary font-semibold">Sign in</a>';

  // Re-attach event listener to new link
  const newSwitch = document.getElementById('switchLink');
  if (newSwitch) {
    newSwitch.addEventListener('click', (e) => {
      e.preventDefault();
      switchToLogin();
    });
  }
}

// Handle login
async function handleLogin(e) {
  e.preventDefault();

  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const password = document.getElementById('loginPassword').value;
  const rememberMe = document.getElementById('rememberMe').checked;

  // Validate inputs
  if (!validateEmail(email)) {
    showError('loginEmail', 'Please enter a valid email');
    return;
  }

  if (!password) {
    showError('loginPassword', 'Password is required');
    return;
  }

  // Clear any stale cached user before login
  AgriAidAPI.removeUser();

  try {
    const response = await AgriAidAPI.login(email, password, rememberMe);
    const { user, token, message } = response || {};

    if (!user || !token) {
      throw new Error(message || 'Invalid login response');
    }

    // Check if verified (except for admin/superadmin)
    if (user.role !== 'admin' && user.role !== 'superadmin' && !user.verified) {
      showAlert('warning', 'Account Pending Verification', 'Your account is waiting for MAO approval. Please check back later.');
      return;
    }

    // Store token and cached user then redirect immediately
    AgriAidAPI.setToken(token);
    AgriAidAPI.setUser(user);
    showAlert('success', 'Login Successful', `Welcome back, ${user.name}!`);
    redirectToDashboard(user.role);
  } catch (error) {
    console.error('Login error:', error);
    const message = error?.message || 'Please check your email and password';
    if (message.toLowerCase().includes('pending verification') || message.toLowerCase().includes('verification')) {
      showAlert('warning', 'Login Pending', message);
    } else {
      showAlert('error', 'Login Failed', message);
    }
  }
}

// Handle registration
async function handleRegister(e) {
  e.preventDefault();

  const role = document.querySelector('input[name="role"]:checked')?.value;
  const name = document.getElementById('registerName').value.trim();
  const email = document.getElementById('registerEmail').value.trim();
  const password = document.getElementById('registerPassword').value;
  const confirmPass = document.getElementById('confirmPassword').value;
  const agreeTerms = document.getElementById('agreeTerms').checked;

  // Validate role
  if (!role) {
    showAlert('error', 'Role Required', 'Please select your role (Farmer or Buyer).');
    return;
  }

  // Block admin/superadmin self-registration
  if (role === 'admin' || role === 'superadmin') {
    showAlert('error', 'Access Denied', 'Administrative accounts can only be created by the Super Admin.');
    return;
  }

  // Validate name
  if (name.length < 2) {
    showError('registerName', 'Please enter your full name');
    return;
  }

  // Validate email
  if (!validateEmail(email)) {
    showError('registerEmail', 'Please enter a valid email');
    return;
  }

  // Validate password
  if (password.length < 8) {
    showError('registerPassword', 'Password must be at least 8 characters');
    return;
  }

  // Validate password match
  if (password !== confirmPass) {
    showError('confirmPassword', 'Passwords do not match');
    return;
  }

  // Validate terms
  if (!agreeTerms) {
    showAlert('error', 'Terms Required', 'Please agree to the Terms of Service and Privacy Policy.');
    return;
  }

  try {
    const userData = {
      role,
      name,
      email,
      password
    };

    // If registration was started via Google and we decoded the ID token into the form,
    // include the Google token so backend can link the account. This allows the user
    // to set a local password as well.
    if (window.googlePending && window.googlePending.credential) {
      userData.googleToken = window.googlePending.credential;
    }

    if (role === 'farmer') {
      userData.farmerDetails = {
        farmName: '',
        farmSize: '',
        farmType: '',
        location: '',
        bankDetails: ''
      };
    }

    if (role === 'buyer') {
      userData.buyerDetails = {
        businessName: '',
        businessType: '',
        deliveryAddress: ''
      };
    }

    const response = await AgriAidAPI.register(userData);
    const { success, user, message } = response || {};

    if (!success || !user) {
      throw new Error(message || 'Invalid registration response');
    }

    showAlert('success', 'Registration Successful', message || 'Your account has been created successfully. Please wait for admin verification.');

    // Clear form
    e.target.reset();

    // Clear any pending Google registration state
    if (window.googlePending) window.googlePending = null;
    if (window.googleAuthRole) window.googleAuthRole = null;

    // Switch to login after a delay
    setTimeout(() => {
      switchToLogin();
      document.getElementById('loginEmail').value = email;
    }, 2000);
  } catch (error) {
    console.error('Registration error:', error);
    showAlert('error', 'Registration Failed', error.message || 'Unable to register at this time.');
  }
}

// Validate email format
function validateEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
}

// Validate password match
function validatePasswordMatch() {
  const passEl = document.getElementById('registerPassword');
  const confirmEl = document.getElementById('confirmPassword');
  if (!passEl || !confirmEl) return;
  const password = passEl.value;
  const confirmPass = confirmEl.value;
  const confirmGroup = confirmEl.closest && confirmEl.closest('.form-group');

  if (!confirmGroup) return;
  if (confirmPass && password !== confirmPass) {
    confirmGroup.classList.add('error');
  } else {
    confirmGroup.classList.remove('error');
  }
}

// Show field error
function showError(fieldId, message) {
  const field = document.getElementById(fieldId);
  if (!field) {
    // Fallback to alert if field not found
    showAlert('error', 'Form Error', message || 'Invalid input');
    return;
  }
  const formGroup = field.closest && field.closest('.form-group');
  const errorElement = formGroup ? formGroup.querySelector('.form-error') : null;

  if (formGroup) formGroup.classList.add('error');
  if (errorElement && message) {
    errorElement.textContent = message;
  }

  // Remove error on input
  field.addEventListener('input', () => {
    if (formGroup) formGroup.classList.remove('error');
  }, { once: true });
}

// Show alert message
function showAlert(type, title, message) {
  // Create alert element
  const alert = document.createElement('div');
  alert.className = `alert alert-${type} animate-slide-down`;
  alert.style.position = 'fixed';
  alert.style.top = '20px';
  alert.style.right = '20px';
  alert.style.zIndex = '10000';
  alert.style.minWidth = '300px';
  alert.style.maxWidth = '400px';

  const icons = {
    success: '✓',
    error: '✕',
    warning: '⚠',
    info: 'ℹ'
  };

  alert.innerHTML = `
    <div class="alert-icon">${icons[type] || 'ℹ'}</div>
    <div class="alert-content">
      <div class="alert-title">${title}</div>
      <div>${message}</div>
    </div>
  `;

  document.body.appendChild(alert);

  // Remove after 5 seconds
  setTimeout(() => {
    alert.style.opacity = '0';
    alert.style.transform = 'translateX(400px)';
    setTimeout(() => alert.remove(), 300);
  }, 5000);
}

// Redirect to dashboard based on role
function redirectToDashboard(role) {
  if (!role) {
    window.location.href = 'index.html';
    return;
  }

  const roleLower = role.toLowerCase();
  const dashboards = {
    farmer: 'farmer-dashboard.html',
    buyer: 'buyer-dashboard.html',
    admin: 'admin-dashboard.html',
    superadmin: 'super-admin-dashboard.html'
  };

  const target = dashboards[roleLower];
  if (target) {
    window.location.replace(target);
  } else {
    window.location.replace('index.html');
  }
}

// ===========================
// LocalStorage Helper Functions
// ===========================

// Get current user
async function getCurrentUser() {
  const cachedUser = AgriAidAPI.getUser();
  const token = AgriAidAPI.getToken();

  if (cachedUser && !token) {
    AgriAidAPI.removeUser();
    return null;
  }

  if (cachedUser && token) {
    return cachedUser;
  }

  if (!token) {
    return null;
  }

  try {
    const response = await AgriAidAPI.getCurrentUser();
    const user = response?.user || null;
    if (user) {
      AgriAidAPI.setUser(user);
    }
    return user;
  } catch (error) {
    if (AgriAidAPI.getToken()) {
      AgriAidAPI.removeToken();
      AgriAidAPI.removeUser();
    }
    return null;
  }
}

function getUsers() {
  return AgriAidUtils.getLocalData('agriaid_users', []);
}

function saveUsers(users) {
  return AgriAidUtils.setLocalData('agriaid_users', users);
}

function setCurrentUser(user) {
  if (user) {
    AgriAidAPI.setUser(user);
  } else {
    AgriAidAPI.removeUser();
  }
}

function generateId(prefix = 'user') {
  const randomSegment = Math.random().toString(36).substring(2, 10);
  const timestampSegment = Date.now().toString(36);
  return `${prefix}_${timestampSegment}_${randomSegment}`;
}

// Logout user
async function logout() {
  try {
    await AgriAidAPI.logout();
  } catch (error) {
    console.log('Logout error:', error);
  }

  AgriAidAPI.removeToken();
  AgriAidAPI.removeUser();
  window.location.href = 'auth.html?mode=login';
}

// Google OAuth Handlers
async function handleGoogleLoginClick() {
  try {
    // Trigger Google Sign-In
    if (window.google?.accounts?.id) {
      window.google.accounts.id.prompt(async (notification) => {
        if (notification.isNotDisplayed && notification.isNotDisplayed()) {
          // If prompt is not displayed, render a hidden button then click it (with retries)
          const container = document.querySelector('#hiddenLoginGoogleContainer');
          if (!container) return;
          try {
            window.google.accounts.id.renderButton(container, { theme: 'outline', size: 'large' });
          } catch (e) {
            console.error('Render hidden login button failed', e);
          }

          // Try clicking the rendered inner element with retries
          let attempts = 0;
          const tryClick = () => {
            attempts++;
            const btn = container.querySelector('div');
            if (btn) {
              btn.click();
            } else if (attempts < 6) {
              setTimeout(tryClick, 250);
            } else {
              console.warn('Hidden GSI button not found after retries');
            }
          };
          setTimeout(tryClick, 100);
        }
      });
    } else {
      showAlert('error', 'Error', 'Google Sign-In not loaded. Please refresh the page.');
    }
  } catch (error) {
    console.error('Google login error:', error);
    showAlert('error', 'Login Error', error.message || 'Failed to authenticate with Google');
  }
}

async function handleGoogleRegisterClick() {
  try {
    const roleElement = document.querySelector('input[name="role"]:checked');
    if (!roleElement) {
      showAlert('warning', 'Role Required', 'Please select your role before signing up with Google');
      return;
    }
    
    // Store the selected role for callback
    window.googleAuthRole = roleElement.value;
    
    // Trigger Google Sign-In
    if (window.google?.accounts?.id) {
      window.google.accounts.id.prompt(async (notification) => {
        if (notification.isNotDisplayed && notification.isNotDisplayed()) {
          const container = document.querySelector('#hiddenRegisterGoogleContainer');
          if (!container) return;
          try {
            window.google.accounts.id.renderButton(container, { theme: 'outline', size: 'large' });
          } catch (e) {
            console.error('Render hidden register button failed', e);
          }

          let attempts = 0;
          const tryClick = () => {
            attempts++;
            const btn = container.querySelector('div');
            if (btn) {
              btn.click();
            } else if (attempts < 6) {
              setTimeout(tryClick, 250);
            } else {
              console.warn('Hidden GSI register button not found after retries');
            }
          };
          setTimeout(tryClick, 100);
        }
      });
    } else {
      showAlert('error', 'Error', 'Google Sign-In not loaded. Please refresh the page.');
    }
  } catch (error) {
    console.error('Google register error:', error);
    showAlert('error', 'Registration Error', error.message || 'Failed to register with Google');
  }
}

// Handle Google Sign-In callback
// Utility: decode a JWT (ID token) payload (unsafe: only for client-side display)
function decodeJwt(token) {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(atob(payload).split('').map(function(c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(json);
  } catch (e) {
    return null;
  }
}

window.handleGoogleSignIn = async function(response) {
  if (!response || !response.credential) {
    showAlert('error', 'Error', 'Failed to get Google credentials');
    return;
  }

  const isRegistration = !!window.googleAuthRole;
  const role = window.googleAuthRole || 'buyer';

  // If this was initiated as a registration, decode token and pre-fill registration form
  if (isRegistration) {
    const info = decodeJwt(response.credential) || {};
    const name = info.name || info.given_name || '';
    const email = (info.email || '').toLowerCase();

    // Preserve the token until user submits the form
    window.googlePending = {
      credential: response.credential,
      role: role
    };

    // Fill form fields
    const nameEl = document.getElementById('registerName');
    const emailEl = document.getElementById('registerEmail');
    const passEl = document.getElementById('registerPassword');
    const confirmEl = document.getElementById('confirmPassword');

    if (nameEl) nameEl.value = name;
    if (emailEl) emailEl.value = email;
    if (passEl) passEl.value = '';
    if (confirmEl) confirmEl.value = '';

    // Select role radio if possible
    try {
      const roleRadio = document.querySelector(`input[name="role"][value="${role}"]`);
      if (roleRadio) roleRadio.checked = true;
    } catch (e) {}

    switchToRegister();
    showAlert('info', 'Google Account Loaded', 'Your Google name and email were filled. Please create a password to finish registration.');
    // Keep googleAuthRole for context until form submit clears it
    return;
  }

  // Otherwise treat as login: send token to backend for authentication
  showLoading(true);
  try {
    const payload = { googleToken: response.credential, role };
    const apiResponse = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await apiResponse.json();
    if (!apiResponse.ok) throw new Error(data.error || 'Authentication failed');

    AgriAidAPI.setToken(data.token);
    AgriAidAPI.setUser(data.user);
    showAlert('success', 'Login Successful', 'Redirecting to dashboard...');
    setTimeout(() => redirectToDashboard(data.user.role), 1500);
  } catch (error) {
    console.error('Google authentication error:', error);
    showAlert('error', 'Authentication Error', error.message || 'An error occurred');
  } finally {
    showLoading(false);
    window.googleAuthRole = null;
  }
};

// Initialize Google Sign-In
function initGoogleSignIn() {
  // Wait for Google library to load
  if (!window.google) {
    setTimeout(initGoogleSignIn, 100);
    return;
  }

  // Prevent double-initialization
  if (window.__gsi_inited) return;

  // Prefer reading client ID from meta tag so it can be changed without editing JS
  const metaClient = document.querySelector('meta[name="google-client-id"]');
  const GOOGLE_CLIENT_ID = metaClient ? metaClient.content : '409841415503-chlfcijfc2phvrmprchm7tuhu8nentj9.apps.googleusercontent.com';

  try {
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: window.handleGoogleSignIn,
      ux_mode: 'popup'
    });
    window.__gsi_inited = true;

    // Create hidden containers for rendering buttons (for button click simulation)
    if (!document.querySelector('#hiddenLoginGoogleContainer')) {
      const loginContainer = document.createElement('div');
      loginContainer.id = 'hiddenLoginGoogleContainer';
      loginContainer.style.display = 'none';
      document.body.appendChild(loginContainer);
    }

    if (!document.querySelector('#hiddenRegisterGoogleContainer')) {
      const registerContainer = document.createElement('div');
      registerContainer.id = 'hiddenRegisterGoogleContainer';
      registerContainer.style.display = 'none';
      document.body.appendChild(registerContainer);
    }

    console.log('Google Sign-In initialized successfully');

    // Render visible GSI button into register container (if present) so chooser reliably appears
    try {
      const regContainer = document.getElementById('registerGoogleGsiContainer');
      if (regContainer && window.google && window.google.accounts && window.google.accounts.id) {
        // Clear any placeholder content
        regContainer.innerHTML = '';
        window.google.accounts.id.renderButton(regContainer, { theme: 'outline', size: 'large' });
      }
    } catch (e) {
      console.warn('Failed to render visible GSI button', e);
    }
  } catch (error) {
    console.error('Google Sign-In initialization error:', error);
  }
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', initGoogleSignIn);

// Also try initializing after a short delay
setTimeout(initGoogleSignIn, 500);

// Check authentication (use in other pages)
function requireAuth(allowedRoles = []) {
  const cachedUser = AgriAidAPI.getUser();
  if (!cachedUser) {
    if (AgriAidAPI.getToken()) {
      AgriAidAPI.removeToken();
      AgriAidAPI.removeUser();
    }
    window.location.href = 'auth.html?mode=login';
    return null;
  }

  // Check role permissions
  if (allowedRoles.length > 0 && !allowedRoles.includes(cachedUser.role)) {
    window.location.href = 'index.html';
    return null;
  }

  return cachedUser;
}

// Export functions for use in other files
window.AgriAidAuth = {
  getCurrentUser,
  requireAuth,
  logout,
  showAlert,
  getUsers,
  saveUsers,
  setCurrentUser,
  generateId,
  getToken: () => AgriAidAPI.getToken(),
  setToken: (token) => AgriAidAPI.setToken(token)
};

// Global logout functions for page buttons and direct calls
window.logout = async function () {
  await logout();
};

window.handleLogout = function (e) {
  if (e && typeof e.preventDefault === 'function') {
    e.preventDefault();
  }
  if (window.AgriAidAuth && typeof window.AgriAidAuth.logout === 'function') {
    window.AgriAidAuth.logout();
    return;
  }
  window.logout();
};
