# 🎯 Template Customization Guide

## 🚀 **Creating a New Project from Template**

### **Step 1: Clone & Setup**

```bash
# Clone the template
git clone https://github.com/yourusername/node-express-template.git my-awesome-project
cd my-awesome-project

# Install dependencies
npm install

# Setup environment
cp .env.template .env
# Edit .env with your project values
```

### **Step 2: Update Project Identity**

**Update `package.json`:**

```json
{
  "name": "my-awesome-project",
  "version": "1.0.0",
  "description": "My awesome project description",
  "author": "Your Name"
  // ... rest stays the same
}
```

**Update `README.md`:**

- Change the title to your project name
- Update the description
- Add project-specific features
- Keep the setup instructions

### **Step 3: Database Setup**

**Option A: Use the same MongoDB:**

```bash
# Just update .env with new database name
MONGODB_URI=mongodb://localhost:27017/my_new_project_db
```

**Option B: New MongoDB Atlas database:**

```bash
# Create new Atlas cluster
# Update .env with new connection string
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/my_new_project_db
```

### **Step 4: Add Your Business Logic**

## 📁 **Adding New Features**

### **Example: Adding a "Product" Feature**

1. **Create Product Model**

   ```bash
   mkdir src/products
   mkdir src/products/schema
   ```

2. **Product Schema** (`src/products/schema/product.model.js`):

   ```javascript
   import mongoose from "mongoose";

   const productSchema = new mongoose.Schema(
     {
       name: { type: String, required: true },
       description: String,
       price: { type: Number, required: true },
       category: String,
       createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
       // Add your product fields here
     },
     { timestamps: true }
   );

   export const Product = mongoose.model("Product", productSchema);
   ```

3. **Product Controller** (`src/products/product.controller.js`):

   ```javascript
   import { Product } from "./schema/product.model.js";
   import { asyncHandler } from "../utility/async-handler.js";
   import { apiResponse } from "../utility/api-response.js";
   import { apiError } from "../utility/api-error.js";

   const createProduct = asyncHandler(async (req, res) => {
     const { name, description, price, category } = req.body;

     const product = await Product.create({
       name,
       description,
       price,
       category,
       createdBy: req.user._id,
     });

     return res
       .status(201)
       .json(new apiResponse(201, product, "Product created successfully"));
   });

   // Add more CRUD operations
   export { createProduct };
   ```

4. **Product Routes** (`src/products/product.routes.js`):

   ```javascript
   import { Router } from "express";
   import { verifyJWT } from "../middlewares/auth.middleware.js";
   import { createProduct } from "./product.controller.js";

   const router = Router();
   router.use(verifyJWT); // All product routes require authentication

   router.route("/").post(createProduct);
   // Add more routes

   export default router;
   ```

5. **Register Routes** (in `src/app.js`):

   ```javascript
   import productRouter from "./products/product.routes.js";

   app.use("/api/v1/products", productRouter);
   ```

## 🔧 **Customizing Existing Features**

### **Email Templates**

Edit `src/utility/email-service.js` to customize:

- Email styling and branding
- Email content and messaging
- Add new email types (welcome, notifications, etc.)

### **User Roles**

Edit `src/users/schema/user.model.js` to add new roles:

```javascript
role: {
  type: String,
  enum: ["user", "provider", "admin", "moderator"], // Add your roles
  default: "user"
}
```

### **Authentication Flow**

- Keep the existing auth system (it's production-ready!)
- Add additional fields to registration if needed
- Customize the user profile structure

## 🧪 **Adding Tests for New Features**

Create `test/product.test.js`:

```javascript
const request = require("supertest");
const { app } = require("../src/app");

describe("Product Management", () => {
  describe("POST /api/v1/products", () => {
    it("should create a new product", async () => {
      // Login first to get auth token
      const loginResponse = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "test@example.com", password: "password123" });

      const token = loginResponse.body.data.accessToken;

      const response = await request(app)
        .post("/api/v1/products")
        .set("Authorization", `Bearer ${token}`)
        .send({
          name: "Test Product",
          price: 99.99,
          category: "Electronics",
        });

      expect(response.status).toBe(201);
      expect(response.body.data.name).toBe("Test Product");
    });
  });
});
```

## 🎯 **What NOT to Change**

Keep these as-is (they're production-ready):

- ✅ **Authentication system** (`src/auth/`)
- ✅ **Email service** (`src/utility/email-service.js`)
- ✅ **Error handling** (`src/utility/`)
- ✅ **Middleware** (`src/middlewares/`)
- ✅ **Database connection** (`src/db/`)
- ✅ **Test setup** (`test/` structure)

## 🚀 **Deployment Checklist**

Before deploying your new project:

1. **Environment Variables**
   - [ ] Update all secrets in production `.env`
   - [ ] Configure production database
   - [ ] Setup production email service

2. **Security**
   - [ ] Generate new JWT secrets
   - [ ] Configure CORS for your domain
   - [ ] Setup rate limiting for production

3. **Monitoring**
   - [ ] Add error tracking (Sentry, etc.)
   - [ ] Setup logging
   - [ ] Configure health checks

---

**🎉 That's it! You now have a production-ready backend with all the essentials, and you can focus 100% on your business logic!**
