# Admin System Quick Start Guide

## 🚀 Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Setup

Add to your `.env` file:

```env
JWT_SECRET_ADMIN=your_super_secret_admin_jwt_key_here
JWT_EXPIRY_ADMIN=7d
```

### 3. Create Initial Admin Account (Manual)

Since seeder files have been removed, create your first admin manually:

**Option A - Direct Database:**

- Use MongoDB Compass or CLI to insert admin document
- Hash password using bcrypt before inserting
- Set adminLevel to "super_admin"

**Option B - Temporary API Access:**

- Temporarily modify admin creation route to skip auth
- Create first admin via API
- Restore normal authentication

### 4. Start the Server

```bash
npm run dev
```

## 🔑 Admin Authentication Flow

### Login Admin

```bash
POST /api/v1/admin/login
Content-Type: application/json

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
      "_id": "674a...",
      "fullname": "Super Admin",
      "email": "admin@example.com",
      "adminLevel": "super_admin"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### Use Token for Protected Routes

```bash
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

## 📋 Common Admin Operations

### Create Service Category (Admin Only)

```bash
POST /api/v1/service-categories
Authorization: Bearer {token}
Content-Type: application/json

{
  "name": "Home Cleaning",
  "description": "Professional home cleaning services",
  "icon": "🏠"
}
```

### Get Admin Profile

```bash
GET /api/v1/admin/profile
Authorization: Bearer {token}
```

### Create New Admin (Super Admin Only)

```bash
POST /api/v1/admin/create
Authorization: Bearer {token}
Content-Type: application/json

{
  "fullname": "Category Manager",
  "email": "manager@example.com",
  "password": "Manager@123",
  "adminLevel": "manager",
  "permissions": ["manage_categories"],
  "managedSections": ["categories"]
}
```

## 🧪 Testing

### Run Admin System Tests

```bash
npm test -- admin.test.js
```

### Manual Testing with curl

```bash
# Login
curl -X POST http://localhost:8000/api/v1/admin/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Admin@123"}'

# Get Profile (replace TOKEN with actual token)
curl -X GET http://localhost:8000/api/v1/admin/profile \
  -H "Authorization: Bearer TOKEN"
```

## 🛡️ Security Features

- ✅ JWT-based authentication
- ✅ Password hashing with bcrypt
- ✅ Role-based access control
- ✅ Permission-based route protection
- ✅ Account status management
- ✅ Input validation

## 🔧 Customization

### Add New Permission

1. Update admin model permissions array
2. Create middleware check
3. Apply to protected routes

### Create Custom Admin Level

```javascript
// In admin creation
{
  "adminLevel": "content_moderator",
  "permissions": ["moderate_content", "view_reports"],
  "managedSections": ["content", "reports"]
}
```

## 🗂️ File Structure

```
src/admin/
├── admin.model.js          # Admin schema and methods
├── admin.controller.js     # Admin CRUD operations
├── admin.routes.js         # Admin API routes
├── README.md               # Detailed documentation
└── QUICKSTART.md           # Quick start guide

test/
└── admin.integration.spec.js # Comprehensive test suite

src/middlewares/
└── adminAuth.middleware.js # JWT verification & permissions
└── serviceCategory.routes.js # Updated with admin auth
```

## 🚨 Important Notes

1. **Change Default Password**: Always change the default admin password in production
2. **Environment Variables**: Keep JWT secrets secure and different for each environment
3. **Permissions**: Follow principle of least privilege when assigning permissions
4. **Testing**: Run tests before deploying to ensure system integrity

## 📱 API Endpoints Summary

| Method | Endpoint         | Auth | Permission      | Description    |
| ------ | ---------------- | ---- | --------------- | -------------- |
| POST   | `/admin/login`   | ❌   | -               | Admin login    |
| GET    | `/admin/profile` | ✅   | -               | Get profile    |
| PATCH  | `/admin/profile` | ✅   | -               | Update profile |
| POST   | `/admin/logout`  | ✅   | -               | Logout         |
| POST   | `/admin/create`  | ✅   | `manage_admins` | Create admin   |
| GET    | `/admin/all`     | ✅   | `manage_admins` | List admins    |
| GET    | `/admin/:id`     | ✅   | `manage_admins` | Get admin      |
| PATCH  | `/admin/:id`     | ✅   | `manage_admins` | Update admin   |
| DELETE | `/admin/:id`     | ✅   | `manage_admins` | Delete admin   |

## 🔄 Maintenance Commands

```bash
# Run full test suite
npm test

# Start development server
npm run dev
```

You're all set! 🎉 The admin system is ready for production use.
