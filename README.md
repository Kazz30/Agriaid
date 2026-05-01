# AgriAid Backend

Node.js/Express backend API for the AgriAid agricultural marketplace application.

## Features

- **Authentication & Authorization**: JWT-based auth with role-based access control
- **User Management**: Farmers, buyers, admins, and super admins
- **Product Listings**: CRUD operations for agricultural products
- **Order Management**: Complete order lifecycle with status tracking
- **Messaging System**: Real-time communication between users
- **Review System**: Product reviews and ratings
- **Complaint Management**: User complaint handling
- **Announcement System**: Admin announcements
- **Shopping Cart**: Persistent cart functionality
- **System Reports**: User feedback and admin reporting
- **Dashboard Statistics**: Analytics for admins

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: SQLite3
- **Authentication**: JWT (jsonwebtoken)
- **Password Hashing**: bcryptjs
- **Validation**: express-validator
- **CORS**: cors

## Installation

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Database Setup**
   The database is automatically initialized from `agriaid_database.sql` when the server starts.

3. **Environment Variables** (Optional)
   Create a `.env` file in the root directory:
   ```
   PORT=3000
   JWT_SECRET=your_secret_key_here
   ```

## Running the Server

**Development Mode:**
```bash
npm run dev
```

**Production Mode:**
```bash
npm start
```

The server will start on `http://localhost:3000` by default.

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update user profile

### Users (Admin Only)
- `GET /api/users` - Get all users
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id/verify` - Verify user account
- `DELETE /api/users/:id` - Delete user

### Listings
- `GET /api/listings` - Get all listings (with filters)
- `GET /api/listings/:id` - Get listing by ID
- `POST /api/listings` - Create new listing (farmers only)
- `PUT /api/listings/:id` - Update listing
- `DELETE /api/listings/:id` - Delete listing

### Orders
- `GET /api/orders` - Get user's orders
- `GET /api/orders/:id` - Get order by ID
- `POST /api/orders` - Create new order (buyers only)
- `PUT /api/orders/:id/status` - Update order status

### Announcements
- `GET /api/announcements` - Get all announcements
- `GET /api/announcements/:id` - Get announcement by ID
- `POST /api/announcements` - Create announcement (admin only)
- `PUT /api/announcements/:id` - Update announcement
- `DELETE /api/announcements/:id` - Delete announcement

### Messages
- `GET /api/messages` - Get user's messages
- `GET /api/messages/conversation/:userId` - Get conversation with user
- `POST /api/messages` - Send message
- `PUT /api/messages/:id/read` - Mark message as read
- `DELETE /api/messages/:id` - Delete message

### Reviews
- `GET /api/reviews` - Get all reviews (with filters)
- `GET /api/reviews/:id` - Get review by ID
- `POST /api/reviews` - Create review (buyers only)
- `PUT /api/reviews/:id` - Update review
- `DELETE /api/reviews/:id` - Delete review

### Complaints
- `GET /api/complaints` - Get user's complaints
- `GET /api/complaints/:id` - Get complaint by ID
- `POST /api/complaints` - Create complaint
- `PUT /api/complaints/:id/status` - Update complaint status (admin only)
- `DELETE /api/complaints/:id` - Delete complaint (admin only)

### Cart
- `GET /api/cart` - Get cart items
- `POST /api/cart` - Add item to cart
- `PUT /api/cart/:id` - Update cart item
- `DELETE /api/cart/:id` - Remove item from cart
- `DELETE /api/cart` - Clear cart

### Reports (Admin Only)
- `GET /api/reports` - Get system reports
- `POST /api/reports` - Create system report
- `PUT /api/reports/:id/read` - Mark report as read
- `DELETE /api/reports/:id` - Delete report
- `GET /api/reports/stats` - Get dashboard statistics

## Authentication

Include the JWT token in the Authorization header:
```
Authorization: Bearer <your_jwt_token>
```

## User Roles

- **buyer**: Can browse listings, place orders, leave reviews, send messages
- **farmer**: Can create/manage listings, manage orders, send messages
- **admin**: All buyer/farmer permissions + user management, announcements, complaint handling
- **superadmin**: All admin permissions + system reports access

## Database Schema

The application uses SQLite with the following tables:
- `users` - User accounts and profiles
- `listings` - Product listings
- `orders` - Order records
- `order_items` - Individual order line items
- `announcements` - Admin announcements
- `messages` - User messages
- `reviews` - Product reviews
- `complaints` - User complaints
- `cart_items` - Shopping cart items
- `system_reports` - System feedback reports

## Frontend Integration

Update your frontend JavaScript files to use the API endpoints instead of localStorage. For example:

```javascript
// Instead of localStorage.getItem('agriaid_users')
fetch('/api/users', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
})
.then(res => res.json())
.then(data => {
  // Handle response
});
```

## Development

- The server auto-restarts on file changes in development mode
- Database is initialized automatically on startup
- CORS is enabled for cross-origin requests
- Input validation using express-validator
- Password hashing with bcryptjs

## Security Features

- JWT token authentication
- Password hashing
- Input validation and sanitization
- Role-based access control
- CORS protection
- SQL injection prevention (parameterized queries)

## License

ISC