# 🚀 Upgrade to Provider API Documentation

## Overview

This API allows regular users to upgrade their account to become service providers on the platform.

---

## 📋 API Endpoint

### **Upgrade User to Provider**

**POST** `/api/v1/auth/upgrade-to-provider`

**Authentication:** Required (JWT Token)
**Content-Type:** `application/json`

---

## 🎯 Request Body

```javascript
{
  "serviceName": "Professional Home Cleaning", // Required - String
  "serviceCategory": "64f8a123b45c67d890123456", // Required - ServiceCategory ObjectId
  "experienceYears": 5, // Required - Number (0-50)
  "hourlyPrice": 25.00, // Required - Number (minimum 0)
  "serviceDescription": "I provide thorough and reliable cleaning services...", // Optional - String (max 1000 chars)
  "serviceLocation": "12345" // Optional - Zipcode String
}
```

### **Field Descriptions:**

| Field                | Type     | Required | Description                                         |
| -------------------- | -------- | -------- | --------------------------------------------------- |
| `serviceName`        | String   | ✅       | Name of the service provider will offer             |
| `serviceCategory`    | ObjectId | ✅       | Valid ServiceCategory ID from categories collection |
| `experienceYears`    | Number   | ✅       | Years of experience (0-50)                          |
| `hourlyPrice`        | Number   | ✅       | Hourly rate for services (minimum 0)                |
| `serviceDescription` | String   | ❌       | Detailed description of services (max 1000 chars)   |
| `serviceLocation`    | String   | ❌       | Service area zipcode                                |

---

## ✅ Success Response

**Status Code:** `201 Created`

```javascript
{
  "statusCode": 201,
  "data": {
    "_id": "64f8a123b45c67d890123456",
    "fullname": "John Smith",
    "firstName": "John",
    "lastName": "Smith",
    "email": "john@example.com",
    "mobile": "+1234567890",
    "avatar": "https://cloudinary.com/...",
    "role": "provider",
    "isPremiumMember": false,
    "payouts": 0,
    "services": [],
    "initialService": {
      "name": "Professional Home Cleaning",
      "category": "64f8a123b45c67d890123456",
      "experienceYears": 5,
      "hourlyPrice": 25,
      "description": "I provide thorough and reliable cleaning services...",
      "location": {
        "zipCode": "12345",
        "serviceRadius": 50
      }
    },
    "averageRating": 0,
    "totalReviews": 0,
    "isVerified": false,
    "preferences": {
      "minBookingPrice": 0,
      "maxTravelDistance": 25,
      "acceptsOnlineBookings": true,
      "requiresDeposit": false,
      "depositPercentage": 0
    },
    "stats": {
      "totalBookings": 0,
      "completedBookings": 0,
      "cancelledBookings": 0,
      "responseTimeHours": 24,
      "completionRate": 0
    }
  },
  "message": "Successfully upgraded to provider",
  "success": true
}
```

---

## ❌ Error Responses

### **404 - User Not Found**

```javascript
{
  "statusCode": 404,
  "message": "User not found",
  "success": false
}
```

### **409 - Already a Provider**

```javascript
{
  "statusCode": 409,
  "message": "User is already a provider",
  "success": false
}
```

### **400 - Missing Required Fields**

```javascript
{
  "statusCode": 400,
  "message": "Service name, category, experience, and hourly price are required",
  "success": false
}
```

### **400 - Invalid Service Category**

```javascript
{
  "statusCode": 400,
  "message": "Invalid or inactive service category",
  "success": false
}
```

### **401 - Unauthorized**

```javascript
{
  "statusCode": 401,
  "message": "Unauthorized request",
  "success": false
}
```

---

## 🔄 Process Flow

1. **Authentication Check**: Verify user is logged in
2. **User Validation**: Check if user exists and isn't already a provider
3. **Category Validation**: Verify service category exists and is active
4. **Data Processing**: Process and validate all input fields
5. **Database Transaction**:
   - Create new Provider record with user data
   - Delete original User record to prevent duplicates
6. **Response**: Return formatted provider data

---

## 🛡️ Security & Validation

### **Authentication:**

- JWT token required in Authorization header
- User must be logged in as a regular user (not already a provider)

### **Data Validation:**

- Service category must exist in ServiceCategory collection
- Experience years: 0-50 range
- Hourly price: minimum 0
- Business type: enum validation

### **Database Integrity:**

- Uses MongoDB transactions to ensure data consistency
- Prevents duplicate provider accounts
- Maintains referential integrity

---

## 💡 Frontend Integration Example

```javascript
const upgradeToProvider = async (providerData) => {
  const token = localStorage.getItem("authToken");

  const response = await fetch("/api/v1/auth/upgrade-to-provider", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      serviceName: providerData.serviceName,
      serviceCategory: providerData.categoryId,
      experienceYears: parseInt(providerData.experience),
      hourlyPrice: parseFloat(providerData.hourlyRate),
      serviceDescription: providerData.description,
      serviceLocation: providerData.zipcode,
    }),
  });

  const result = await response.json();

  if (result.success) {
    // Update user role in frontend state
    // Redirect to provider dashboard
    localStorage.setItem("userRole", "provider");
    window.location.href = "/provider-dashboard";
  } else {
    // Handle error
    alert(result.message);
  }
};
```

---

## 📝 Form Example (React)

```jsx
const UpgradeToProviderForm = () => {
  const [formData, setFormData] = useState({
    serviceName: "",
    serviceCategory: "",
    experienceYears: 0,
    hourlyPrice: 0,
    serviceDescription: "",
    serviceLocation: "",
  });

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const result = await upgradeToProvider(formData);
      // Handle success
    } catch (error) {
      // Handle error
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="text"
        placeholder="Service Name"
        value={formData.serviceName}
        onChange={(e) =>
          setFormData({ ...formData, serviceName: e.target.value })
        }
        required
      />

      <select
        value={formData.serviceCategory}
        onChange={(e) =>
          setFormData({ ...formData, serviceCategory: e.target.value })
        }
        required
      >
        <option value="">Select Category</option>
        {categories.map((cat) => (
          <option key={cat._id} value={cat._id}>
            {cat.name}
          </option>
        ))}
      </select>

      <input
        type="number"
        placeholder="Years of Experience"
        value={formData.experienceYears}
        onChange={(e) =>
          setFormData({ ...formData, experienceYears: e.target.value })
        }
        min="0"
        max="50"
        required
      />

      <input
        type="number"
        step="0.01"
        placeholder="Hourly Price ($)"
        value={formData.hourlyPrice}
        onChange={(e) =>
          setFormData({ ...formData, hourlyPrice: e.target.value })
        }
        min="0"
        required
      />

      <textarea
        placeholder="Service Description (Optional)"
        value={formData.serviceDescription}
        onChange={(e) =>
          setFormData({ ...formData, serviceDescription: e.target.value })
        }
        maxLength="1000"
      />

      <input
        type="text"
        placeholder="Service Area Zipcode (Optional)"
        value={formData.serviceLocation}
        onChange={(e) =>
          setFormData({ ...formData, serviceLocation: e.target.value })
        }
      />

      <button type="submit">Upgrade to Provider</button>
    </form>
  );
};
```

---

## 🎯 Key Features

1. **Seamless Transition**: Maintains user data while upgrading role
2. **Initial Service Setup**: Captures service intent for first service creation
3. **Business Information**: Stores business details for provider profile
4. **Location Support**: Zipcode-based service area definition
5. **Transaction Safety**: Uses database transactions for data integrity
6. **Validation**: Comprehensive input validation and error handling

---

## 📊 Database Changes

### **Before Upgrade (User Collection):**

```javascript
{
  "_id": "64f8a123b45c67d890123456",
  "fullname": "John Smith",
  "email": "john@example.com",
  "role": "user",
  // ... other user fields
}
```

### **After Upgrade (Provider Collection):**

```javascript
{
  "_id": "64f8a123b45c67d890123456", // Same ID maintained
  "fullname": "John Smith",
  "email": "john@example.com",
  "role": "provider", // Role changed
  "initialService": { /* service intent */ },
  "businessInfo": { /* business details */ },
  // ... provider-specific fields
}
```

The original User record is deleted to prevent login conflicts and ensure single source of truth.

---

## 🚀 Next Steps After Upgrade

1. **Provider Onboarding**: Guide through profile completion
2. **Service Creation**: Help create first actual service from initial service data
3. **Verification Process**: Submit documents for provider verification
4. **Profile Enhancement**: Add feature video, portfolio images
5. **Booking Setup**: Configure availability and preferences
