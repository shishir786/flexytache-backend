# 🎥 Provider Feature Video API Documentation

## Overview

Providers can upload a feature video that will be displayed on their profile to showcase their services and skills.

## 📋 Features

- Upload feature videos (MP4, MOV, AVI supported)
- Auto-generated video thumbnails
- Video metadata (title, description, duration)
- Profile integration
- Secure video storage via Cloudinary

---

## 🚀 API Endpoints

### 1. **Upload Feature Video**

**POST** `/api/v1/users/upload-feature-video`

**Authentication:** Required (JWT Token)
**Authorization:** Provider only

**Content-Type:** `multipart/form-data`

#### Request Body:

```javascript
{
  "video": File, // Video file (required)
  "title": "String", // Video title (optional, max 100 chars)
  "description": "String" // Video description (optional, max 500 chars)
}
```

#### Response:

```javascript
{
  "statusCode": 200,
  "data": {
    "featureVideo": {
      "url": "https://res.cloudinary.com/...",
      "thumbnail": "https://res.cloudinary.com/...",
      "title": "My Service Showcase",
      "description": "Professional cleaning services...",
      "duration": 120, // seconds
      "uploadedAt": "2024-01-15T10:30:00.000Z"
    }
  },
  "message": "Feature video uploaded successfully",
  "success": true
}
```

#### Error Responses:

```javascript
// 400 - Bad Request
{
  "statusCode": 400,
  "message": "Video file is required",
  "success": false
}

// 403 - Forbidden
{
  "statusCode": 403,
  "message": "Only providers can upload feature videos",
  "success": false
}

// 400 - Upload Failed
{
  "statusCode": 400,
  "message": "Video upload failed",
  "success": false
}
```

---

### 2. **Delete Feature Video**

**DELETE** `/api/v1/users/delete-feature-video`

**Authentication:** Required (JWT Token)
**Authorization:** Provider only

#### Response:

```javascript
{
  "statusCode": 200,
  "data": {},
  "message": "Feature video deleted successfully",
  "success": true
}
```

#### Error Responses:

```javascript
// 403 - Forbidden
{
  "statusCode": 403,
  "message": "Only providers can manage feature videos",
  "success": false
}

// 404 - Not Found
{
  "statusCode": 404,
  "message": "No feature video found",
  "success": false
}
```

---

### 3. **Get Provider Profile (Public)**

**GET** `/api/v1/users/provider/:providerId`

**Authentication:** Not required
**Public endpoint**

#### Response:

```javascript
{
  "statusCode": 200,
  "data": {
    "_id": "64f8a123b45c67d890123456",
    "fullname": "John Smith",
    "email": "john@example.com",
    "avatar": "https://cloudinary.com/...",
    "averageRating": 4.8,
    "totalReviews": 156,
    "isVerified": true,
    "featureVideo": {
      "url": "https://res.cloudinary.com/...",
      "thumbnail": "https://res.cloudinary.com/...",
      "title": "Professional Cleaning Services",
      "description": "Watch how I transform your space...",
      "duration": 120,
      "uploadedAt": "2024-01-15T10:30:00.000Z"
    },
    "initialService": {
      "name": "Home Cleaning",
      "category": {
        "name": "Cleaning",
        "slug": "cleaning",
        "icon": "https://cloudinary.com/..."
      },
      "experienceYears": 5,
      "hourlyPrice": 25
    },
    "businessInfo": {
      "businessName": "John's Cleaning Service",
      "businessType": "individual"
    },
    "stats": {
      "totalBookings": 245,
      "completedBookings": 238,
      "completionRate": 97.1
    }
  },
  "message": "Provider profile retrieved successfully",
  "success": true
}
```

---

## 📊 Database Schema Updates

### Provider Model Enhancement:

```javascript
featureVideo: {
  url: { type: String }, // Cloudinary video URL
  thumbnail: { type: String }, // Video thumbnail URL
  title: { type: String, maxlength: 100 },
  description: { type: String, maxlength: 500 },
  duration: { type: Number }, // duration in seconds
  uploadedAt: { type: Date, default: Date.now },
}
```

### Profile Completion Update:

- Profile completion now includes feature video (8 fields total)
- Feature video adds 12.5% to profile completion score

---

## 🛡️ Security & Validation

### File Upload Restrictions:

- **File Types:** MP4, MOV, AVI, WebM
- **File Size:** Maximum 50MB (recommended)
- **Duration:** Maximum 5 minutes (recommended)

### Access Control:

- Only authenticated providers can upload/delete videos
- Feature video is publicly viewable on provider profiles
- Videos are stored securely on Cloudinary

---

## 💡 Frontend Integration Examples

### Upload Feature Video:

```javascript
const uploadFeatureVideo = async (videoFile, title, description) => {
  const formData = new FormData();
  formData.append("video", videoFile);
  formData.append("title", title);
  formData.append("description", description);

  const response = await fetch("/api/v1/users/upload-feature-video", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  return response.json();
};
```

### Display on Provider Profile:

```javascript
const ProviderProfile = ({ provider }) => {
  return (
    <div className="provider-profile">
      <h1>{provider.fullname}</h1>

      {provider.featureVideo && (
        <div className="feature-video">
          <h3>{provider.featureVideo.title}</h3>
          <video controls poster={provider.featureVideo.thumbnail} width="100%">
            <source src={provider.featureVideo.url} type="video/mp4" />
          </video>
          <p>{provider.featureVideo.description}</p>
        </div>
      )}

      {/* Rest of profile content */}
    </div>
  );
};
```

---

## 🎯 Benefits

1. **Enhanced Provider Profiles:** Providers can showcase their work visually
2. **Increased Trust:** Video content builds customer confidence
3. **Better Conversion:** Visual demonstrations improve booking rates
4. **Professional Presentation:** Elevates provider credibility
5. **SEO Benefits:** Rich media content improves search visibility

---

## 📝 Notes

- Feature videos are optional but recommended for providers
- Videos should showcase the provider's skills and services
- Quality videos significantly improve profile engagement
- Providers can update their feature video anytime
- Old videos are automatically replaced when new ones are uploaded
