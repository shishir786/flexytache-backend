# 🚀 Node.js Express Backend Template

A **production-ready, feature-rich backend template** built with Node.js, Express, and MongoDB. Perfect for rapidly bootstrapping new projects with authentication, email services, file uploads, and comprehensive testing.

## ✨ **Features Overview**

### 🔐 **Authentication & Security**

- **JWT Authentication** with access & refresh tokens
- **Role-based Access Control** (User/Provider roles)
- **Secure Password Management** with bcrypt
- **Forgot Password with OTP** via email
- **Bearer Token Authentication** following REST standards
- **Rate Limiting** and security middleware

### 📧 **Email System**

- **Professional HTML Email Templates**
- **OTP Generation & Verification**
- **Nodemailer Integration** with Gmail support
- **Password Reset Confirmation** emails
- **Responsive Email Design**

### 🏗️ **Architecture**

- **Modular/Domain-driven Structure**
- **Clean Separation of Concerns**
- **Centralized Error Handling**
- **Standardized API Responses**
- **Async Error Wrapper Pattern**

### 🗄️ **Database**

- **MongoDB with Mongoose**
- **Schema Validation & Indexing**
- **Auto-cleanup with TTL Indexes**
- **Data Relationship Management**
- **French Mobile Number Validation**

### ☁️ **File Management**

- **Cloudinary Integration**
- **Multer File Upload Handling**
- **Image Processing Pipeline**

### 🧪 **Testing**

- **Comprehensive Jest Test Suite**
- **Integration Testing Examples**
- **API Endpoint Testing**
- **NestJS-style Test Organization**

## 🚀 **Quick Start**

### **1. Clone & Install**

```bash
git clone <your-template-repo-url>
cd your-project-name
npm install
```

### **2. Environment Setup**

```bash
# Copy environment template
cp .env.template .env

# Edit .env with your configuration
nano .env
```

### **3. Database Setup**

```bash
# Make sure MongoDB is running locally OR
# Use MongoDB Atlas connection string in .env
```

### **4. Create Initial Admin**

```bash
# Create the first super admin account
npm run admin:seed
```

**Default Admin Credentials:**

- Email: `admin@example.com`
- Password: `Admin@123`

⚠️ **Important**: Change the password after first login!

### **5. Run Development Server**

```bash
npm run dev
```

### **6. Run Tests**

```bash
npm test
```

## 📁 **Project Structure**

```
src/
├── auth/                    # Authentication module
│   ├── auth.controller.js   # Auth endpoints (login, register, forgot password)
│   ├── auth.routes.js       # Auth routing
│   └── schema/              # Auth-related schemas
│       └── password-reset.model.js
├── users/                   # User management module
│   ├── schema/              # User schemas
│   │   ├── user.model.js    # User model
│   │   └── provider.model.js # Provider model
│   └── user.controller.js   # User management endpoints
├── middlewares/             # Custom middleware
│   ├── auth.middleware.js   # JWT verification
│   └── multer.middleware.js # File upload handling
├── utility/                 # Utility services
│   ├── api-error.js         # Error handling
│   ├── api-response.js      # Response formatting
│   ├── async-handler.js     # Async error wrapper
│   ├── cloudinary.js        # File upload service
│   ├── email-service.js     # Email service
│   └── otp-service.js       # OTP generation & verification
├── db/                      # Database configuration
│   └── db-connect.js        # MongoDB connection
├── constants.js             # Application constants
├── app.js                   # Express app configuration
└── server.js                # Server entry point

test/                        # Test suite
├── auth.test.js             # Authentication tests
├── forgot-password-flow.test.js # Password reset tests
└── user.test.js             # User management tests

public/temp/                 # Temporary file storage
```

## 🔧 **API Endpoints**

### **Authentication**

```
POST   /api/v1/auth/register          # User registration
POST   /api/v1/auth/login             # User login
POST   /api/v1/auth/logout            # User logout
POST   /api/v1/auth/refresh-token     # Refresh access token
POST   /api/v1/auth/forgot-password   # Request password reset OTP
POST   /api/v1/auth/verify-reset-otp  # Verify OTP (OTP only!)
POST   /api/v1/auth/reset-password    # Reset password (Bearer token)
POST   /api/v1/auth/change-password   # Change password (authenticated)
```

### **User Management**

```
GET    /api/v1/auth/me                # Get current user
POST   /api/v1/auth/upgrade-to-provider # Upgrade to provider role
```

## 🌟 **Key Features Explained**

### **Improved UX - OTP Verification**

- **Step 1**: User provides email → Receives OTP
- **Step 2**: User provides **ONLY OTP** (no need to re-enter email!)
- **Step 3**: User resets password with Bearer token

### **Security Best Practices**

- Passwords hashed with bcrypt
- JWT tokens with secure expiration
- Rate limiting on sensitive endpoints
- CORS protection
- Input validation and sanitization

### **Email System**

- Professional HTML templates
- OTP delivery with clear instructions
- Password reset confirmations
- Fallback text versions

## 🔐 **Environment Variables**

Create a `.env` file with these variables:

```bash
# Server Configuration
PORT=2500
NODE_ENV=development

# Database
MONGODB_URI=mongodb://localhost:27017/your-database

# JWT Secrets
ACCESS_TOKEN_SECRET=your_super_secret_access_token_here
REFRESH_TOKEN_SECRET=your_super_secret_refresh_token_here
RESET_TOKEN_SECRET=your_super_secret_reset_token_here

# Email Configuration
EMAIL_SERVICE=gmail
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_gmail_app_password
EMAIL_FROM=noreply@yourdomain.com

# OTP Configuration
OTP_SECRET=your_super_secret_otp_key_here

# Cloudinary (Optional)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# CORS (Optional)
CORS_ORIGIN=http://localhost:3000
```

## 🧪 **Testing**

Run the comprehensive test suite:

```bash
# Run all tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch

# Run verbose tests
npm run test:verbose
```

## 📦 **Deployment**

### **Production Build**

```bash
npm start
```

### **Docker (Coming Soon)**

```bash
docker build -t your-app .
docker run -p 2500:2500 your-app
```

## 🔄 **Customizing for Your Project**

1. **Update Project Info**
   - Change package.json name and description
   - Update this README with your project details

2. **Add Your Models**
   - Create new schema files in appropriate modules
   - Add relationships to existing user models

3. **Extend Controllers**
   - Add business-specific endpoints
   - Implement your domain logic

4. **Configure Email Templates**
   - Update email templates in `utility/email-service.js`
   - Customize branding and styling

5. **Add Business Logic**
   - Create new modules following the existing structure
   - Add domain-specific middleware

## 🛠️ **Built With**

- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MongoDB** - Database
- **Mongoose** - ODM
- **JWT** - Authentication
- **Bcrypt** - Password hashing
- **Nodemailer** - Email service
- **Cloudinary** - File uploads
- **Jest** - Testing framework
- **Multer** - File handling

## 📝 **Scripts**

```bash
npm run dev          # Start development server with nodemon
npm start            # Start production server
npm test             # Run test suite
npm run test:watch   # Run tests in watch mode
npm run test:coverage # Run tests with coverage report
```

## 🤝 **Contributing**

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 **License**

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙏 **Acknowledgments**

- Clean architecture patterns
- Security best practices
- Modern Node.js development standards
- Comprehensive testing approaches

---

**🚀 Ready to build something amazing? This template gives you the foundation to focus on your business logic!**
