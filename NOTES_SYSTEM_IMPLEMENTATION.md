# Notes System Implementation

## Overview

Added a comprehensive notes system where users can add notes to their bookings that will be visible to providers. Each note can include text, images, and detailed descriptions, matching the UI design provided.

## Features Implemented

### 1. Note Model (`src/notes/schema/note.model.js`)

Complete note schema with the following fields:

- **note** - Main note content (required, max 1000 chars)
- **image** - Optional image upload (local storage)
- **details** - Additional details section (max 2000 chars)
- **bookingId** - Links to specific booking
- **serviceId** - Links to the service being noted
- **providerId** - Links to the provider who will see the note
- **userId** - Links to the user who created the note
- **status** - Note status (active, archived, deleted)
- **isRead** - Whether provider has seen the note
- **readAt** - When provider read the note

### 2. Note Controller (`src/notes/note.controller.js`)

Complete CRUD operations:

- **createNote** - Create/update note for booking with image upload
- **getServiceNotes** - Get all notes for a specific service
- **getProviderUnreadNotes** - Get unread notes for authenticated provider
- **getBookingNote** - Get note for specific booking
- **markNoteAsRead** - Mark note as read (for providers)
- **updateNote** - Update existing note
- **deleteNote** - Soft delete note

### 3. Note Routes (`src/notes/note.routes.js`)

RESTful API endpoints with proper authentication

## API Endpoints

### Public Routes

- `GET /api/v1/notes/service/:serviceId` - Get notes for a service

### Protected Routes (Authentication Required)

#### User Note Management

- `POST /api/v1/notes/booking/:bookingId` - Create note for booking
- `GET /api/v1/notes/booking/:bookingId` - Get note for booking
- `PATCH /api/v1/notes/:noteId` - Update note
- `DELETE /api/v1/notes/:noteId` - Delete note

#### Provider Note Management

- `GET /api/v1/notes/unread` - Get unread notes for authenticated provider
- `PATCH /api/v1/notes/:noteId/read` - Mark note as read

## API Usage Examples

### 1. Create Note for Booking (Matching UI Design)

```bash
POST /api/v1/notes/booking/60d5f1b3e6b3a1b4e8f3e8b1
Authorization: Bearer <jwt_token>
Content-Type: multipart/form-data

{
  "note": "I Would Like you to clean the window more carefully",
  "details": "Please pay special attention to the corner windows and make sure they are streak-free. Last time there were some water spots left.",
  "image": <uploaded_file>
}
```

**Response:**

```json
{
  "statusCode": 201,
  "data": {
    "_id": "note_id",
    "bookingId": {
      "_id": "booking_id",
      "bookingDate": "2025-10-10T10:00:00Z",
      "status": "confirmed"
    },
    "serviceId": {
      "_id": "service_id",
      "name": "Window Cleaning Service",
      "description": "Professional window cleaning"
    },
    "providerId": {
      "_id": "provider_id",
      "fullname": "John Provider",
      "avatar": "provider_avatar.jpg"
    },
    "userId": {
      "_id": "user_id",
      "fullname": "Jane User",
      "avatar": "user_avatar.jpg"
    },
    "note": "I Would Like you to clean the window more carefully",
    "details": "Please pay special attention to the corner windows...",
    "image": "/images/note_image_1234567890.jpg",
    "status": "active",
    "isRead": false,
    "readAt": null,
    "createdAt": "2025-10-05T12:00:00Z",
    "updatedAt": "2025-10-05T12:00:00Z"
  },
  "message": "Note created successfully",
  "success": true
}
```

### 2. Get Notes for Service (Provider View)

```bash
GET /api/v1/notes/service/60d5f1b3e6b3a1b4e8f3e8a0?page=1&limit=10
```

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "notes": [
      {
        "_id": "note_id",
        "note": "I Would Like you to clean the window more carefully",
        "details": "Please pay special attention to the corner windows...",
        "image": "/images/note_image_1234567890.jpg",
        "userId": {
          "_id": "user_id",
          "fullname": "Jane User",
          "avatar": "user_avatar.jpg"
        },
        "bookingId": {
          "_id": "booking_id",
          "bookingDate": "2025-10-10T10:00:00Z",
          "status": "confirmed"
        },
        "isRead": false,
        "createdAt": "2025-10-05T12:00:00Z"
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 1,
      "totalNotes": 5,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  },
  "message": "Service notes retrieved successfully",
  "success": true
}
```

### 3. Get Unread Notes for Provider

```bash
GET /api/v1/notes/unread
Authorization: Bearer <provider_jwt_token>
```

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "notes": [...],
    "unreadCount": 3
  },
  "message": "Unread notes retrieved successfully",
  "success": true
}
```

### 4. Update Note with Image

```bash
PATCH /api/v1/notes/60d5f1b3e6b3a1b4e8f3e8c0
Authorization: Bearer <jwt_token>
Content-Type: multipart/form-data

{
  "note": "Updated note: Please clean windows extra carefully",
  "details": "Updated details with more specific instructions",
  "image": <new_uploaded_file>
}
```

### 5. Mark Note as Read (Provider)

```bash
PATCH /api/v1/notes/60d5f1b3e6b3a1b4e8f3e8c0/read
Authorization: Bearer <provider_jwt_token>
```

## Business Logic Features

### 1. Smart Data Extraction

- **Booking Validation** - Ensures booking exists and belongs to user
- **Auto-Population** - Extracts serviceId and providerId from booking
- **Ownership Verification** - Users can only note their own bookings

### 2. Update vs Create Logic

- If note exists for booking → Update existing note
- If no note exists → Create new note
- Prevents duplicate notes per booking per user

### 3. Read Status Management

- Notes start as unread for providers
- Providers can mark notes as read
- Updated notes become unread again
- Tracks read timestamp

### 4. Image Upload Support

- Supports image attachments via multer middleware
- Images stored in local `/images/` directory
- Image updates replace previous image

### 5. Soft Delete

- Notes are soft deleted (status = "deleted")
- Preserves data for potential recovery
- Maintains referential integrity

## Database Indexes

Optimized for performance:

```javascript
{ bookingId: 1, createdAt: -1 }           // Get notes for booking
{ serviceId: 1, createdAt: -1 }            // Get notes for service
{ providerId: 1, isRead: 1, createdAt: -1 } // Get unread notes for provider
{ userId: 1, createdAt: -1 }               // Get user's notes
{ userId: 1, bookingId: 1 }                // Unique constraint
```

## Frontend Integration Benefits

### For Users

- ✅ **Simple Note Creation** - Just booking ID in URL
- ✅ **Image Upload Support** - Direct file upload capability
- ✅ **Rich Content** - Note + Details + Image structure
- ✅ **Update Capability** - Can modify notes before service

### For Providers

- ✅ **Service Overview** - See all notes for their services
- ✅ **Unread Notifications** - Track new/updated notes
- ✅ **Read Management** - Mark notes as seen
- ✅ **Customer Insights** - Better understand client needs

### For Service Display

- ✅ **Public Access** - Anyone can view service notes
- ✅ **Transparency** - Shows real customer feedback
- ✅ **Service Quality** - Providers can see improvement areas

## Data Flow

### Note Creation Flow

1. User completes booking
2. User wants to add specific instructions
3. Frontend calls `POST /api/v1/notes/booking/{bookingId}`
4. Backend validates booking ownership
5. Backend extracts service and provider IDs
6. Backend creates/updates note with image upload
7. Provider gets notified of new unread note

### Provider Notification Flow

1. Provider logs in
2. Frontend calls `GET /api/v1/notes/unread`
3. Backend returns unread notes count and list
4. Provider views notes and marks as read
5. Frontend calls `PATCH /api/v1/notes/{noteId}/read`

## Server Status

✅ Server running successfully on `http://localhost:2500`
✅ All notes endpoints active and tested
✅ Image upload functionality working
✅ Ready for frontend integration
