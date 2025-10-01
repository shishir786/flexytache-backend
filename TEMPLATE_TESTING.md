# 🧪 Template Testing Guide

## ✅ **Template Verification Checklist**

Use this checklist to verify your template works correctly for new projects:

### **🔧 Basic Setup Test**

```bash
# 1. Clone template
git clone your-template-repo new-test-project
cd new-test-project

# 2. Install dependencies
npm install

# 3. Setup environment
cp .env.template .env
# Edit .env with test values

# 4. Start development server
npm run dev
```

**Expected Result:** Server starts without errors on port 2500

### **🧪 Run Test Suite**

```bash
# Run all tests
npm test

# Expected: All tests pass
# ✅ Authentication tests
# ✅ Forgot password flow tests
# ✅ User management tests
```

### **🔐 Authentication Flow Test**

**1. User Registration:**

```bash
curl -X POST http://localhost:2500/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Test",
    "lastName": "User",
    "email": "test@example.com",
    "password": "password123",
    "mobile": "+33123456789",
    "address": "123 Test Street"
  }'
```

**2. User Login:**

```bash
curl -X POST http://localhost:2500/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

**3. Forgot Password Flow:**

```bash
# Request OTP
curl -X POST http://localhost:2500/api/v1/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com"}'

# Verify OTP (use OTP from console/email)
curl -X POST http://localhost:2500/api/v1/auth/verify-reset-otp \
  -H "Content-Type: application/json" \
  -d '{"otp": "123456"}'

# Reset Password (use token from verify response)
curl -X POST http://localhost:2500/api/v1/auth/reset-password \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "newPassword": "newPassword123",
    "confirmPassword": "newPassword123"
  }'
```

## 🎯 **Template Features Verification**

### **✅ Core Features Checklist**

- [ ] **Server starts successfully**
- [ ] **Database connects without errors**
- [ ] **All test suites pass**
- [ ] **User registration works**
- [ ] **User login works**
- [ ] **JWT tokens are generated**
- [ ] **Protected routes require authentication**
- [ ] **Forgot password OTP sends** (check console if email disabled)
- [ ] **OTP verification works**
- [ ] **Password reset with Bearer token works**
- [ ] **File upload endpoints exist** (if Cloudinary configured)
- [ ] **Email service initializes** (check for connection errors)

### **🔧 Configuration Test**

**Environment Variables Test:**

```bash
# Check required environment variables exist in .env.template:
# - MONGODB_URI
# - ACCESS_TOKEN_SECRET
# - REFRESH_TOKEN_SECRET
# - RESET_TOKEN_SECRET
# - EMAIL_USER
# - EMAIL_PASSWORD
# - OTP_SECRET
```

**Database Connection Test:**

```javascript
// Should see in console:
// "Connected to MongoDB, host: your-mongodb-host"
```

**Email Service Test:**

```bash
# Test email endpoint (if needed)
curl -X POST http://localhost:2500/api/v1/auth/test-email \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com"}'
```

## 🚀 **Quick Template Validation Script**

Create this script to test your template quickly:

**`test-template.sh`:**

```bash
#!/bin/bash

echo "🧪 Testing Template Setup..."

# Test 1: Dependencies
echo "📦 Testing dependencies..."
npm install > /dev/null 2>&1
if [ $? -eq 0 ]; then
  echo "✅ Dependencies installed successfully"
else
  echo "❌ Dependencies installation failed"
  exit 1
fi

# Test 2: Environment setup
echo "🔧 Testing environment setup..."
if [ -f ".env.template" ]; then
  echo "✅ Environment template exists"
  cp .env.template .env
  echo "✅ Environment file created"
else
  echo "❌ Environment template missing"
  exit 1
fi

# Test 3: Start server (background)
echo "🚀 Testing server startup..."
timeout 10s npm run dev > server.log 2>&1 &
SERVER_PID=$!
sleep 5

# Test 4: Server health check
if curl -s http://localhost:2500/api/v1/auth > /dev/null; then
  echo "✅ Server started successfully"
else
  echo "❌ Server failed to start"
  kill $SERVER_PID 2>/dev/null
  exit 1
fi

# Test 5: Run test suite
echo "🧪 Running test suite..."
npm test > test.log 2>&1
if [ $? -eq 0 ]; then
  echo "✅ All tests passed"
else
  echo "❌ Some tests failed"
  echo "Check test.log for details"
fi

# Cleanup
kill $SERVER_PID 2>/dev/null
rm -f server.log test.log

echo "🎉 Template validation complete!"
```

## 📋 **Template Release Checklist**

Before using your template for new projects:

### **Documentation:**

- [ ] README.md is comprehensive and clear
- [ ] TEMPLATE_CUSTOMIZATION.md has step-by-step instructions
- [ ] .env.template has all required variables documented
- [ ] API endpoints are documented

### **Code Quality:**

- [ ] All console.log statements removed (except essential ones)
- [ ] No hardcoded values in source code
- [ ] All secrets use environment variables
- [ ] Error handling is consistent
- [ ] Code is well-commented

### **Security:**

- [ ] .env is in .gitignore
- [ ] No sensitive data in repository
- [ ] Strong default validation rules
- [ ] Rate limiting is configured
- [ ] CORS is properly configured

### **Testing:**

- [ ] All existing tests pass
- [ ] Test data doesn't conflict with production
- [ ] Test cleanup works properly
- [ ] Mock services work in test environment

### **Deployment Ready:**

- [ ] Production environment variables documented
- [ ] Database connection strings are configurable
- [ ] Health check endpoints exist
- [ ] Logging is configurable

---

**🎯 Once this checklist passes, your template is ready to use for any new project!**
