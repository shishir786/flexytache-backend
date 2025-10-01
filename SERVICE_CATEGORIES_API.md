# 🏷️ Service Categories API Documentation

Dynamic service category management system allowing admins to create, update, and manage service categories that are used throughout the application.

## 📋 **Features**

- ✅ **Dynamic Categories**: No hardcoded enums, fully manageable via API
- ✅ **Admin Control**: Only admins can create/update/delete categories
- ✅ **Public Access**: Anyone can view active categories
- ✅ **Auto-slug Generation**: Automatic URL-friendly slug creation
- ✅ **Status Management**: Enable/disable categories without deletion
- ✅ **Ordering**: Custom sort order for categories
- ✅ **Usage Validation**: Prevents deletion of categories in use

## 🔗 **API Endpoints**

### **Public Endpoints (No Authentication Required)**

#### **1. Get All Service Categories**

```
GET /api/v1/service-categories
```

**Query Parameters:**

- `includeInactive` (optional): Set to "true" to include inactive categories

**Response:**

```json
{
  "statusCode": 200,
  "data": [
    {
      "_id": "64a1b2c3d4e5f6789012345",
      "name": "Home Services",
      "slug": "home_services",
      "description": "Cleaning, maintenance, repairs, gardening",
      "icon": "🏠",
      "isActive": true,
      "sortOrder": 1,
      "createdAt": "2024-10-01T10:00:00.000Z"
    }
  ],
  "message": "Service categories fetched successfully",
  "success": true
}
```

#### **2. Get Single Service Category**

```
GET /api/v1/service-categories/:identifier
```

**Parameters:**

- `identifier`: Category ID or slug

**Example:**

```bash
GET /api/v1/service-categories/home_services
GET /api/v1/service-categories/64a1b2c3d4e5f6789012345
```

### **Admin Endpoints (Authentication + Admin Role Required)**

#### **3. Create Service Category**

```
POST /api/v1/service-categories
```

**Headers:**

```
Authorization: Bearer your_admin_token
Content-Type: application/json
```

**Request Body:**

```json
{
  "name": "Pet Services",
  "description": "Pet grooming, walking, sitting, and veterinary services",
  "icon": "🐕",
  "sortOrder": 10
}
```

**Response:**

```json
{
  "statusCode": 201,
  "data": {
    "_id": "64a1b2c3d4e5f6789012346",
    "name": "Pet Services",
    "slug": "pet_services",
    "description": "Pet grooming, walking, sitting, and veterinary services",
    "icon": "🐕",
    "isActive": true,
    "sortOrder": 10,
    "createdBy": "64a1b2c3d4e5f6789012340",
    "createdAt": "2024-10-01T11:00:00.000Z",
    "updatedAt": "2024-10-01T11:00:00.000Z"
  },
  "message": "Service category created successfully",
  "success": true
}
```

#### **4. Update Service Category**

```
PUT /api/v1/service-categories/:id
```

**Request Body (all fields optional):**

```json
{
  "name": "Pet Care Services",
  "description": "Updated description for pet care services",
  "icon": "🐾",
  "sortOrder": 5,
  "isActive": true
}
```

#### **5. Delete Service Category**

```
DELETE /api/v1/service-categories/:id
```

**Note:** Cannot delete categories that are being used by services.

#### **6. Toggle Category Status**

```
PATCH /api/v1/service-categories/:id/toggle-status
```

Toggles the `isActive` status of a category.

#### **7. Reorder Categories**

```
POST /api/v1/service-categories/reorder
```

**Request Body:**

```json
{
  "categoryOrders": [
    { "id": "64a1b2c3d4e5f6789012345", "sortOrder": 1 },
    { "id": "64a1b2c3d4e5f6789012346", "sortOrder": 2 },
    { "id": "64a1b2c3d4e5f6789012347", "sortOrder": 3 }
  ]
}
```

## 🔧 **Updated Service Usage**

### **Upgrade to Provider (Updated)**

Now uses category ID instead of hardcoded enum:

```json
{
  "serviceName": "Professional Home Cleaning",
  "serviceCategory": "64a1b2c3d4e5f6789012345",
  "experienceYears": 5,
  "hourlyPrice": 25.5,
  "serviceDescription": "Professional cleaning services",
  "serviceLocation": "75001",
  "businessName": "Clean Solutions",
  "businessType": "individual"
}
```

## 📝 **Default Categories**

The system comes with these default categories:

1. **Home Services** - 🏠
2. **Beauty & Wellness** - 💅
3. **Tutoring & Education** - 📚
4. **Tech Services** - 💻
5. **Automotive** - 🚗
6. **Event Services** - 🎉
7. **Health & Fitness** - 💪
8. **Business Services** - 💼
9. **Other Services** - 📋

## 🎯 **Usage Examples**

### **Frontend: Get Categories for Dropdown**

```javascript
const fetchCategories = async () => {
  const response = await fetch("/api/v1/service-categories");
  const data = await response.json();

  return data.data.map((category) => ({
    value: category._id,
    label: category.name,
    icon: category.icon,
  }));
};
```

### **Admin: Create New Category**

```javascript
const createCategory = async (categoryData) => {
  const token = localStorage.getItem("adminToken");

  const response = await fetch("/api/v1/service-categories", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(categoryData),
  });

  return response.json();
};
```

### **Provider Registration with Category**

```javascript
const upgradeToProvider = async (providerData) => {
  const token = localStorage.getItem("accessToken");

  const response = await fetch("/api/v1/auth/upgrade-to-provider", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      serviceName: "Home Cleaning",
      serviceCategory: "64a1b2c3d4e5f6789012345", // Use category ID
      experienceYears: 5,
      hourlyPrice: 25.5,
    }),
  });

  return response.json();
};
```

## 🔐 **Admin Role Setup**

To create an admin user, you can either:

1. **Manually update a user in database:**

   ```javascript
   db.users.updateOne(
     { email: "admin@yourapp.com" },
     { $set: { role: "admin" } }
   );
   ```

2. **Create an admin seeder script**
3. **Add admin creation endpoint** (protected)

## ✅ **Benefits of Dynamic Categories**

- **🎯 Flexible**: Add new service types without code changes
- **🏗️ Scalable**: Easy to expand as business grows
- **👥 User-Friendly**: Admins can manage categories via API/UI
- **🔒 Secure**: Only admins can modify categories
- **📊 Organized**: Custom sorting and status management

---

**🚀 This system replaces hardcoded enums with a flexible, admin-managed category system!**
