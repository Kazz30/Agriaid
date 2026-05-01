# AgriAid Backend Setup

This directory contains the PHP backend API for the AgriAid application.

## Prerequisites

- PHP 7.4 or higher
- MySQL 5.7 or higher
- Composer (for dependency management)
- Apache/Nginx web server with mod_rewrite enabled

## Installation

1. **Install PHP Dependencies**
   ```bash
   cd backend
   composer install
   ```

2. **Database Setup**
   - Create a MySQL database named `agriaid`
   - Update database credentials in `api.php`:
     ```php
     define('DB_HOST', 'localhost');
     define('DB_NAME', 'agriaid');
     define('DB_USER', 'your_username');
     define('DB_PASS', 'your_password');
     ```

3. **Run Database Setup Script**
   ```bash
   php setup.php
   ```
   This will create all necessary tables and insert sample data.

4. **Configure Web Server**
   - Point your web server document root to the `backend` directory
   - Ensure `.htaccess` is enabled (for Apache)
   - Make sure the `uploads` directory is writable by the web server

5. **Update Frontend**
   - Include the `api-client.js` file in your HTML pages
   - Update existing JavaScript files to use `AgriAidAPI` instead of localStorage operations

## API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `POST /api/auth/logout` - User logout
- `GET /api/auth/me` - Get current user

### Users
- `GET /api/users` - Get all users (admin only)
- `GET /api/users/{id}` - Get user by ID
- `PUT /api/users/{id}` - Update user
- `DELETE /api/users/{id}` - Delete user (superadmin only)
- `PUT /api/users/{id}/verify` - Verify user (admin only)

### Listings
- `GET /api/listings` - Get all listings
- `GET /api/listings/{id}` - Get listing by ID
- `POST /api/listings` - Create listing
- `PUT /api/listings/{id}` - Update listing
- `DELETE /api/listings/{id}` - Delete listing

### Orders
- `GET /api/orders` - Get orders
- `GET /api/orders/{id}` - Get order by ID
- `POST /api/orders` - Create order
- `PUT /api/orders/{id}` - Update order
- `PUT /api/orders/{id}/status` - Update order status

### Messages
- `GET /api/messages` - Get messages
- `POST /api/messages` - Send message
- `PUT /api/messages/{id}/read` - Mark message as read

### Announcements
- `GET /api/announcements` - Get announcements
- `POST /api/announcements` - Create announcement
- `PUT /api/announcements/{id}` - Update announcement
- `DELETE /api/announcements/{id}` - Delete announcement

### Reviews
- `GET /api/reviews` - Get reviews
- `POST /api/reviews` - Create review

### Complaints
- `GET /api/complaints` - Get complaints
- `POST /api/complaints` - Create complaint
- `PUT /api/complaints/{id}` - Update complaint

### File Upload
- `POST /api/upload` - Upload file

## Security Features

- JWT-based authentication
- Password hashing with bcrypt
- CORS protection
- Input validation
- SQL injection prevention
- XSS protection headers

## File Structure

```
backend/
├── api.php              # Main API router
├── Database.php         # Database connection class
├── Auth.php            # Authentication class
├── User.php            # User model
├── Listing.php         # Listing model
├── Order.php           # Order model
├── Message.php         # Message model
├── Announcement.php    # Announcement model
├── Review.php          # Review model
├── Complaint.php       # Complaint model
├── setup.php           # Database setup script
├── composer.json       # PHP dependencies
├── .htaccess           # Apache configuration
└── uploads/            # File upload directory
```

## Usage Examples

### Login
```javascript
const response = await AgriAidAPI.login('user@example.com', 'password');
if (response.success) {
    console.log('Logged in:', response.user);
}
```

### Get Listings
```javascript
const response = await AgriAidAPI.getListings({ category: 'vegetables' });
if (response.success) {
    console.log('Listings:', response.listings);
}
```

### Create Order
```javascript
const response = await AgriAidAPI.createOrder({
    items: [
        { listingId: 'listing_1', quantity: 10 }
    ]
});
```

## Troubleshooting

1. **Database Connection Issues**
   - Verify database credentials in `api.php`
   - Ensure MySQL server is running
   - Check database user permissions

2. **File Upload Issues**
   - Ensure `uploads` directory is writable
   - Check PHP upload limits in `php.ini`

3. **CORS Issues**
   - Verify API base URL in `api-client.js`
   - Check CORS headers in `api.php`

4. **Authentication Issues**
   - Verify JWT secret key is set
   - Check token expiration
   - Ensure proper Authorization headers

## Development

To add new API endpoints:
1. Add route to the `$routes` array in `api.php`
2. Create corresponding method in the appropriate model class
3. Add method to `AgriAidAPI` in `api-client.js`

## Production Deployment

1. Change JWT secret key to a secure random string
2. Update database credentials for production
3. Enable SSL/HTTPS
4. Configure proper file permissions
5. Set up log rotation
6. Enable PHP error logging