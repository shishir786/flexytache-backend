# ObjectId Constructor Error Fix

## Error Description

The server was throwing a `TypeError: Class constructor ObjectId cannot be invoked without 'new'` error when trying to create reviews.

## Root Cause

In the review model's static methods (`getServiceStats` and `getProviderStats`), we were using:

```javascript
mongoose.Types.ObjectId(serviceId); // ❌ Incorrect - missing 'new'
```

## Fix Applied

Updated both static methods to use the correct constructor syntax:

```javascript
new mongoose.Types.ObjectId(serviceId); // ✅ Correct - with 'new'
```

## Files Modified

1. `src/reviews/schema/review.model.js`
   - Fixed `getServiceStats` method (line ~142)
   - Fixed `getProviderStats` method (line ~256)

## Changes Made

### Before (Causing Error):

```javascript
serviceId: mongoose.Types.ObjectId(serviceId),
providerId: mongoose.Types.ObjectId(providerId),
```

### After (Fixed):

```javascript
serviceId: new mongoose.Types.ObjectId(serviceId),
providerId: new mongoose.Types.ObjectId(providerId),
```

## Result

✅ Server now starts successfully without errors
✅ Review creation endpoint should now work properly
✅ Service and provider statistics calculations will function correctly

## Server Status

- Server running on: `http://localhost:2500`
- MongoDB connection: Successful
- All review endpoints: Ready for testing
