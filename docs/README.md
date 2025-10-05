# Admin Management System

The admin management system provides a complete solution for managing administrative users with role-based permissions and access control.

## Features

- **Simplified Admin Model**: Contains only essential fields (fullname, email, password, profileImage)
- **Role-Based Access Control**: Multiple admin levels with granular permissions
- **JWT Authentication**: Secure token-based authentication for admin routes
- **Permission Management**: Fine-grained control over admin capabilities
- **Super Admin Seeder**: Essential utility to create initial super admin

## Admin Model

### Schema Structure

```javascript
{
  fullname: String,        // Admin's full name
  email: String,           // Unique email address
  password: String,        // Hashed password
  profileImage: String,    // Profile image URL
  adminLevel: String,      // 'super_admin', 'admin', 'manager', 'moderator'
  permissions: [String],   // Array of permission strings
  managedSections: [String], // Sections this admin can manage
  isActive: Boolean        // Account status
}
```

### Admin Levels

1. **super_admin**: Full system access, can manage all admins
2. **admin**: Can manage users, services, and categories
3. **manager**: Can manage specific sections based on permissions
4. **moderator**: Limited access for content moderation

### Available Permissions

- `manage_users`: User management operations
- `manage_providers`: Provider account management
- `manage_categories`: Service category management
- `manage_bookings`: Booking system management
- `manage_services`: Service listing management
- `manage_admins`: Admin account management
- `view_analytics`: Access to analytics and reports
- `manage_settings`: System settings management

## API Endpoints

### Public Routes

#### POST /api/v1/admin/login

Login an admin user.

**Request Body:**

```json
{
  "email": "admin@example.com",
  "password": "Admin@123"
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "admin": {
      "_id": "admin_id",
      "fullname": "Admin Name",
      "email": "admin@example.com",
      "adminLevel": "super_admin"
    },
    "accessToken": "jwt_token_here"
  }
}
```

### Protected Routes (Require Authentication)

#### GET /api/v1/admin/profile

Get current admin profile.

**Headers:**

```
Authorization: Bearer {jwt_token}
```

#### PATCH /api/v1/admin/profile

Update admin profile.

**Request Body:**

```json
{
  "fullname": "Updated Name",
  "profileImage": "new_image_url"
}
```

#### POST /api/v1/admin/logout

Logout current admin.

#### POST /api/v1/admin/create

Create a new admin (requires `manage_admins` permission).

**Request Body:**

```json
{
  "fullname": "New Admin",
  "email": "newadmin@example.com",
  "password": "NewAdmin@123",
  "adminLevel": "manager",
  "permissions": ["manage_categories"],
  "managedSections": ["categories"]
}
```

#### GET /api/v1/admin/all

Get all admins (requires `manage_admins` permission).

#### GET /api/v1/admin/:id

Get specific admin details (requires `manage_admins` permission).

#### PATCH /api/v1/admin/:id

Update admin details (requires `manage_admins` permission).

#### DELETE /api/v1/admin/:id

Delete admin (requires `manage_admins` permission).

#### PATCH /api/v1/admin/:id/toggle-status

Toggle admin active status (requires `manage_admins` permission).

## Authentication Middleware

### verifyAdminJWT

Verifies JWT token and sets `req.admin` with admin data.

### requirePermission(permission)

Checks if the authenticated admin has the specified permission.

**Usage:**

```javascript
router.post(
  "/protected-route",
  verifyAdminJWT,
  requirePermission("manage_categories"),
  controller
);
```

## Super Admin Setup

### Quick Setup with Seeder

The easiest way to create your initial super admin:

```bash
npm run admin:seed
```

**Default Credentials:**

- Email: `admin@example.com`
- Password: `Admin@123`

⚠️ **Important**: Change the password immediately after first login!

### Manual Admin Setup (Alternative)

If you prefer manual setup, you can create admin accounts manually:

1. **Direct Database Method:**
   - Use MongoDB Compass or database CLI
   - Insert admin document with hashed password
   - Set appropriate permissions and admin level

2. **Alternative API Method:**
   - Temporarily modify admin creation route to allow first admin
   - Create first admin through API
   - Remove temporary modifications

### Admin Account Structure

```javascript
{
  fullname: "Super Admin",
  email: "admin@example.com",
  password: "hashedPasswordHere",
  adminLevel: "super_admin",
  permissions: ["manage_users", "manage_admins", "manage_categories"],
  managedSections: ["all"],
  isActive: true
}
```

## Usage Examples

### Creating an Admin with Specific Permissions

```javascript
const newAdmin = await Admin.create({
  fullname: "Category Manager",
  email: "categorymanager@example.com",
  password: "Manager@123",
  adminLevel: "manager",
  permissions: ["manage_categories", "view_analytics"],
  managedSections: ["categories", "analytics"],
});
```

### Checking Permissions in Controllers

```javascript
import { requirePermission } from "../middlewares/adminAuth.middleware.js";

// In route definition
router.post(
  "/categories",
  verifyAdminJWT,
  requirePermission("manage_categories"),
  createCategory
);

// In controller (req.admin is available)
export const createCategory = async (req, res) => {
  const adminId = req.admin._id;
  // Controller logic here
};
```

## Security Features

1. **Password Hashing**: Passwords are hashed using bcrypt
2. **JWT Tokens**: Secure token-based authentication
3. **Permission Validation**: Each protected route validates permissions
4. **Account Status**: Admins can be deactivated without deletion
5. **Email Uniqueness**: Prevents duplicate admin accounts

## Testing

Run admin system tests:

```bash
npm test -- admin.test.js
```

The test suite covers:

- Admin registration and authentication
- Protected route access
- Permission-based authorization
- Data validation
- Error handling

## Integration with Service Categories

The service category management routes are protected with admin authentication:

```javascript
// Public routes
GET /api/v1/service-categories        // Get all categories
GET /api/v1/service-categories/:id    // Get single category

// Admin-only routes (require admin auth + manage_categories permission)
POST /api/v1/service-categories       // Create category
PUT /api/v1/service-categories/:id    // Update category
DELETE /api/v1/service-categories/:id // Delete category
PATCH /api/v1/service-categories/:id/toggle-status // Toggle status
POST /api/v1/service-categories/reorder // Reorder categories
```

## Environment Variables

Add to your `.env` file:

```env
JWT_SECRET_ADMIN=your_admin_jwt_secret_here
JWT_EXPIRY_ADMIN=7d
```

## Best Practices

1. **Least Privilege**: Give admins only the permissions they need
2. **Regular Audits**: Review admin accounts and permissions regularly
3. **Strong Passwords**: Enforce strong password requirements
4. **Activity Logging**: Consider adding audit logs for admin actions
5. **Two-Factor Authentication**: Consider implementing 2FA for additional security

## Error Handling

The system includes comprehensive error handling for:

- Invalid credentials
- Missing permissions
- Malformed requests
- Database errors
- Authentication failures

All errors follow the standard API response format:

```json
{
  "success": false,
  "message": "Error description",
  "statusCode": 400
}
```
