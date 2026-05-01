# Google OAuth Login Issue - Fixed

## Problem Summary
Users who registered via "Continue with Google" button couldn't log in using email/password credentials, even though they appeared to have set a password during registration.

## Root Cause
When users register with Google OAuth:
1. A new account is created with `password` field set to `'GOOGLE_AUTH'`
2. A password setup modal appears, offering the user the option to set a password
3. **The issue**: If the password setup failed silently or wasn't properly saved, the password field remained as `'GOOGLE_AUTH'`
4. When trying to log in with email/password, the backend checks if `password === 'GOOGLE_AUTH'` and rejects the login

## Solution Implemented

### 1. **Fixed Password Setup Modal** (auth.html & auth.js)
- Made password fields truly optional (removed `required` attribute)
- Updated validation to allow users to skip password setup entirely
- Added clear messaging: "Leave blank to skip"
- If user leaves both password fields blank, it now correctly skips password setup

### 2. **Added Password Update in Profiles** (farmer-profile.html & buyer-profile.html)
- Added a "Change Password" section to both farmer and buyer profile pages
- Users can now set/update their password anytime from their profile settings
- Password field is optional (users can skip password-based login if they prefer Google OAuth)
- Confirm password field appears only when user starts typing in the password field

### 3. **Updated Profile Handlers** (farmer.js & buyer-profile.html)
- Profile update now includes password change handling
- Passwords are validated:
  - Minimum 6 characters
  - Both password fields must match if a password is provided
  - Can be left blank to skip password update
- Uses the `/api/auth/set-password` endpoint to securely update passwords
- Clear success/warning messages inform user of the outcome

## How It Works Now

### For Google OAuth Users:

**During Registration:**
1. User clicks "Sign up with Google"
2. Selects their role (Farmer/Buyer)
3. Google authentication completes
4. **Password Setup Modal** appears with two options:
   - Set a password now (at least 6 characters)
   - Skip for now (can set password later from profile)

**If They Skip During Registration:**
- They can only log in via Google
- They can set a password later from their Profile page

**To Set Password from Profile:**
1. Go to Profile page (Farmer/Buyer)
2. Find "Change Password" section
3. Enter new password (minimum 6 characters)
4. Confirm password
5. Click "Save Changes"
6. Now they can log in with email + password

### For Regular Email/Password Users:
- No changes needed
- Can still update password from profile if desired

## Testing Checklist

- [ ] Register a new account with Google (select role)
- [ ] Skip password setup → can only log in via Google
- [ ] Go to Profile → Set password from there → can now log in with email/password
- [ ] Register another Google account → Set password during modal → can immediately log in with email/password
- [ ] Existing users can update password from profile at anytime

## Technical Details

### API Endpoint Used: `/api/auth/set-password`
```javascript
POST /api/auth/set-password
Authorization: Bearer {token}
{
  "password": "newPassword123"
}
```

### Password Validation:
- Frontend: Minimum 6 characters, must match confirmation
- Backend: Minimum 6 characters (express-validator)
- Password is bcrypt hashed before storing in database
- Legacy plaintext passwords are upgraded on first login

## Files Modified:
1. `auth.html` - Password setup modal markup
2. `auth.js` - Password setup validation & modal handling
3. `farmer-profile.html` - Added password change section
4. `buyer-profile.html` - Added password change section
5. `farmer.js` - Added password update handler to profile save
6. `routes/auth.js` - Already had `/set-password` endpoint (no changes needed)

## User Experience Notes

✅ **Better**: Users now understand when to set a password  
✅ **Flexible**: Can set password anytime from profile  
✅ **Safe**: Passwords are properly hashed and validated  
✅ **Clear**: Error messages explain what went wrong  

## Troubleshooting

**"Still can't log in after setting password?"**
1. Make sure password is at least 6 characters
2. Check that "Confirm Password" matches exactly
3. Try logging out completely and logging back in
4. Use Google OAuth as fallback while password is being set up

**"Forgot password?"**
- Currently: No password reset feature. You must:
  - Use "Continue with Google" to log in
  - Then set a new password from profile
- (Future: Consider adding password reset via email)
