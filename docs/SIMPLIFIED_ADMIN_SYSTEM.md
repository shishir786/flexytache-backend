# Simplified 3-Level Admin System

## 🎯 **Overview**

A streamlined admin system with **3 predefined levels** and **automatic permission assignment**. No more complex permission management - just select the admin level and everything is configured automatically!

## 👥 **3 Admin Levels**

### **1. 🔥 Super Admin**

- **Full Access**: Can do absolutely everything
- **Permissions**: All operations including create/delete admins
- **Use Case**: Platform owners, system administrators

### **2. ⭐ Admin**

- **Management Access**: Can manage everything except admin operations
- **Permissions**: All management operations except `create_admin`, `delete_admin`, and `manage_admins`
- **Use Case**: Senior managers, department heads

### **3. 👁️ Moderator**

- **View-Only + Content Management**: Can only view most things, but has full blog and legal docs access
- **Permissions**: View-only for most sections + full blog and legal docs management
- **Use Case**: Content managers, junior staff

---

## 🔐 **Permission Matrix**

| Operation         | Super Admin | Admin     | Moderator          |
| ----------------- | ----------- | --------- | ------------------ |
| **Users**         | ✅ Manage   | ✅ Manage | 👁️ View Only       |
| **Services**      | ✅ Manage   | ✅ Manage | 👁️ View Only       |
| **Bookings**      | ✅ Manage   | ✅ Manage | 👁️ View Only       |
| **Categories**    | ✅ Manage   | ✅ Manage | 👁️ View Only       |
| **Payments**      | ✅ Manage   | ✅ Manage | 👁️ View Only       |
| **Settings**      | ✅ Manage   | ✅ Manage | 👁️ View Only       |
| **Analytics**     | ✅ View     | ✅ View   | 👁️ View Only       |
| **Blogs**         | ✅ Manage   | ✅ Manage | ✅ **Full Access** |
| **Legal Docs**    | ✅ Manage   | ✅ Manage | ✅ **Full Access** |
| **Create Admin**  | ✅ Yes      | ❌ No     | ❌ No              |
| **Delete Admin**  | ✅ Yes      | ❌ No     | ❌ No              |
| **Manage Admins** | ✅ Yes      | ❌ No     | ❌ No              |
| **View Admins**   | ✅ Yes      | ✅ Yes    | ❌ No              |

---

## 🚀 **API Usage**

### **Create Admin (Simplified)**

**Endpoint**: `POST /api/admin/create`

**Request Body**:

```json
{
  "fullname": "John Doe",
  "email": "john@example.com",
  "password": "securePassword123",
  "adminLevel": "moderator"
}
```

**Admin Level Options**:

- `"super_admin"` - Full access
- `"admin"` - Management access (no admin create/delete)
- `"moderator"` - View-only + full blog access

**Auto-Assigned Permissions**:

- ✅ Permissions are automatically set based on `adminLevel`
- ✅ No need to specify `permissions` or `managedSections`
- ✅ System handles everything automatically

---

## 🔧 **Implementation Details**

### **Automatic Permission Assignment**

When you create an admin with `adminLevel`, the system automatically assigns:

**Super Admin Gets**:

```javascript
permissions: [
  "manage_users",
  "manage_services",
  "manage_bookings",
  "manage_categories",
  "manage_payments",
  "manage_blogs",
  "manage_legaldocs",
  "manage_settings",
  "manage_admins",
  "view_admins",
  "view_analytics",
  "create_admin",
  "delete_admin",
];
```

**Admin Gets**:

```javascript
permissions: [
  "manage_users",
  "manage_services",
  "manage_bookings",
  "manage_categories",
  "manage_payments",
  "manage_blogs",
  "manage_legaldocs",
  "manage_settings",
  "view_admins",
  "view_analytics",
  // Note: NO create_admin, delete_admin, or manage_admins
];
```

**Moderator Gets**:

```javascript
permissions: [
  "view_users",
  "view_services",
  "view_bookings",
  "view_categories",
  "view_payments",
  "view_settings",
  "view_analytics",
  "manage_blogs",
  "manage_legaldocs",
  // Note: Full access to blogs and legal docs, everything else is view-only
];
```

### **Enforcement in Routes**

**Admin Creation** (Super Admin Only):

```javascript
router.route("/create").post(
  requirePermission("create_admin"), // Only super_admin has this
  createAdmin
);
```

**Admin Deletion** (Super Admin Only):

```javascript
router.route("/:adminId").delete(
  requirePermission("delete_admin"), // Only super_admin has this
  deleteAdmin
);
```

**Admin Management** (Super Admin Only):

```javascript
router.route("/:adminId").patch(
  requirePermission("manage_admins"), // Only super_admin has this
  updateAdmin
);
```

**Legal Docs Management** (Admin & Moderator Can Access):

```javascript
router.route("/admin/:type").patch(
  requirePermission("manage_legaldocs"), // admin and moderator have this
  updateLegalDocument
);
```

**Blog Management** (All Levels Can Access):

```javascript
router.route("/").post(
  requireAnyPermission("manage_blogs"), // super_admin, admin, moderator all have this
  createBlog
);
```

### **Middleware Logic**

```javascript
// Super admin bypasses all permission checks
if (req.admin.adminLevel === "super_admin") {
  return next();
}

// Others must have specific permissions
if (!req.admin.permissions.includes(permission)) {
  throw new apiError(403, "Permission denied");
}
```

---

## 📱 **Frontend Integration**

### **Admin Level Dropdown**

```html
<select name="adminLevel" required>
  <option value="">Select Admin Level</option>
  <option value="super_admin">Super Admin (Full Access)</option>
  <option value="admin">Admin (Management Access)</option>
  <option value="moderator">Moderator (View + Blog Access)</option>
</select>
```

### **Permission Display**

```javascript
// Show capabilities based on level
const capabilities = {
  super_admin: "Full system access including admin management",
  admin: "Full management access (cannot create/delete admins)",
  moderator: "View-only access + full blog management",
};
```

---

## ✅ **Benefits**

1. **🎯 Simplicity**: Just select level, no complex permission setup
2. **🔒 Security**: Predefined roles prevent permission escalation
3. **🚀 Speed**: Fast admin creation with automatic configuration
4. **🛡️ Consistency**: Standardized permission sets across the system
5. **📊 Clarity**: Clear understanding of what each level can do

---

## 🧪 **Testing Examples**

### **Create Super Admin**

```bash
curl -X POST "{{base-url}}/admin/create" \
-H "Content-Type: application/json" \
-H "Authorization: Bearer super_admin_token" \
-d '{
  "fullname": "System Administrator",
  "email": "sysadmin@company.com",
  "password": "SecurePass123",
  "adminLevel": "super_admin"
}'
```

### **Create Moderator**

```bash
curl -X POST "{{base-url}}/admin/create" \
-H "Content-Type: application/json" \
-H "Authorization: Bearer super_admin_token" \
-d '{
  "fullname": "Content Manager",
  "email": "content@company.com",
  "password": "ModeratorPass123",
  "adminLevel": "moderator"
}'
```

### **Moderator Trying Unauthorized Action**

```bash
# This will fail with "Permission denied"
curl -X POST "{{base-url}}/admin/create" \
-H "Authorization: Bearer moderator_token"
# Response: 403 - Permission denied: create_admin required
```

### **Moderator Managing Blogs**

```bash
# This will succeed
curl -X POST "{{base-url}}/blogs" \
-H "Authorization: Bearer moderator_token" \
-d '{
  "title": "New Blog Post",
  "content": "Blog content here..."
}'
# Response: 201 - Blog created successfully
```

The system is now clean, simple, and secure! 🎉
