# Google OAuth Setup Guide for AgriAid

This guide explains how to set up Google Account authentication for your AgriAid application.

## Prerequisites

- Node.js installed (v14 or higher)
- npm packages already installed: `google-auth-library`
- A Google Cloud Console project with OAuth 2.0 credentials

## Step 1: Create Google OAuth Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the Google+ API
4. Go to "Credentials" → "Create Credentials" → "OAuth 2.0 Client ID"
5. Choose "Web application"
6. Add authorized JavaScript origins:
   - `http://localhost:3000`
   - `http://localhost`
   - Your production domain (e.g., `https://yourdomain.com`)
7. Add authorized redirect URIs:
   - `http://localhost:3000`
   - `http://localhost`
   - Your production domain
8. Copy your **Client ID** (it will look like: `xxxxxxxxxxxxxx.apps.googleusercontent.com`)

## Step 2: Update Configuration

### Frontend Configuration

Open `auth.html` and update the Google Client ID in both Google button onclick handlers:

```javascript
// Find these lines in auth.js and replace with your Client ID
client_id: 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com'
```

Or set it as an environment variable and update the code to use it.

### Backend Configuration

Open `routes/auth.js` and update the Google OAuth endpoint:

```javascript
// Replace in the /google endpoint
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';
```

## Step 3: Setup Database

Run the setup script to add the `googleId` column to your existing database:

```bash
npm run setup-google-oauth
```

Or manually run:

```bash
node setup-google-oauth.js
```

## Step 4: Update Package.json

Add the setup script to your `package.json`:

```json
{
  "scripts": {
    "start": "node server.js",
    "dev": "nodemon server.js",
    "setup-google-oauth": "node setup-google-oauth.js"
  }
}
```

## Step 5: Environment Variables (Optional)

Create a `.env` file in your project root:

```env
GOOGLE_CLIENT_ID=YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com
PORT=3000
```

Then update your code to use `process.env.GOOGLE_CLIENT_ID`.

## Features Implemented

### Registration with Google
- Users can click "Sign up with Google" button
- System automatically detects if user is new or existing
- New users are created with their Google profile information
- **New accounts are created with `verified: 0` status** - they must be verified by admin before they can login
- Users receive a "Account pending verification" message until admin approves

### Login with Google
- Users can click "Continue with Google" on the login page
- Existing verified users are logged in directly
- New accounts are created if email doesn't exist, but require admin verification
- **Unverified accounts cannot login** - even if authenticated with Google
- Verification can only be done by admin through the admin dashboard

### Verification Workflow
1. User signs up with Google
2. System creates account with `verified: 0`
3. User receives "Account pending verification" message
4. Admin reviews and verifies the account in admin dashboard
5. User can now login with Google

### Benefits
- ✓ No password requirements for Google accounts
- ✓ Automatic profile data from Google (name, avatar)
- ✓ Secure OAuth 2.0 token verification
- ✓ Fallback to email/password authentication still available
- ✓ Admin control over who can access the platform

## Security Notes

1. **Never commit your real Client ID to version control** - use environment variables
2. **Token Verification**: The backend verifies the Google token signature
3. **HTTPS in Production**: Always use HTTPS in production
4. **Token Expiration**: Google ID tokens expire and are verified server-side

## Troubleshooting

### "Account pending verification"
- Your account has been created successfully
- Wait for admin to verify your account before you can login
- Check with administrator about verification status
- This applies to all new users (Google OAuth and regular registration)

### "Google Sign-In script not loading"
- Check browser console for CORS errors
- Verify your domain is added to Google Cloud Console authorized origins
- Clear browser cache and reload

### "Invalid Google token"
- Ensure your Client ID in frontend matches backend Client ID
- Check that the token hasn't expired (should be <1 hour)
- Verify your domain/localhost is in authorized origins

### "Email already registered"
- User already has an account with that email
- They can use the normal login or login with Google if already connected

### Database column not added
- Manually add the column:
  ```sql
  ALTER TABLE users ADD COLUMN googleId TEXT;
  ```

## Testing

1. Start your server: `npm start`
2. Go to `http://localhost:3000/auth.html`
3. Try "Sign up with Google" or "Continue with Google"
4. You should see the Google Sign-In popup
5. After authentication, you'll be logged in and redirected to dashboard

## API Endpoints

### POST /api/auth/google
Authenticates or creates a user via Google OAuth

**Request Body:**
```json
{
  "googleToken": "JWT_TOKEN_FROM_GOOGLE",
  "role": "farmer|buyer"  // Optional, defaults to "buyer"
}
```

**Success Response (Verified User):**
```json
{
  "message": "Login successful with Google",
  "user": {
    "id": "user_...",
    "name": "User Name",
    "email": "user@example.com",
    "role": "farmer|buyer",
    "avatar": "https://...",
    "verified": 1,
    "createdAt": "2024-..."
  },
  "token": "JWT_TOKEN",
  "isNewUser": false
}
```

**Verification Pending Response (New or Unverified User):**
```json
{
  "error": "Account pending verification",
  "isNewUser": true
}
```

When users receive this response, the frontend should:
- Inform them that their account is awaiting admin verification
- Show a message: "Your account has been created successfully. Please wait for admin verification to access the platform."
- Optionally show estimated verification time or contact information

## Files Modified/Created

- ✓ `auth.html` - Added Google Sign-In buttons
- ✓ `auth.js` - Added Google OAuth handlers
- ✓ `routes/auth.js` - Added `/api/auth/google` endpoint
- ✓ `agriaid_database.sql` - Added `googleId` column
- ✓ `setup-google-oauth.js` - Database migration script
- ✓ `GOOGLE_OAUTH_SETUP.md` - This guide

## Next Steps

1. Get your Google Client ID from Google Cloud Console
2. Update the Client ID in `auth.html` and `routes/auth.js`
3. Run the database setup script
4. Test the Google authentication
5. Deploy to production with your domain

## Additional Resources

- [Google Identity Services Documentation](https://developers.google.com/identity/gsi/web)
- [OAuth 2.0 for Web Servers](https://developers.google.com/identity/protocols/oauth2/web-server)
- [Google Cloud Console](https://console.cloud.google.com/)
