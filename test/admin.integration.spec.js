import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "@jest/globals";
import mongoose from "mongoose";
import request from "supertest";
import { Admin } from "../src/admin/schema/admin.model.js";
import app from "../src/app.js";
import { connectDB } from "../src/db/db-connect.js";

describe("Admin System Tests", () => {
  let adminToken;
  let adminId;
  let superAdminToken;
  let superAdminId;

  beforeAll(async () => {
    // Connect to test database
    await connectDB();

    // Clear admin collection
    await Admin.deleteMany({});
  });

  afterAll(async () => {
    // Clean up and close connection
    await Admin.deleteMany({});
    await mongoose.connection.close();
  });

  beforeEach(async () => {
    // Clean admin collection before each test
    await Admin.deleteMany({});
  });

  describe("Admin Registration and Authentication", () => {
    it("should create a super admin", async () => {
      const adminData = {
        fullname: "Super Admin",
        email: "superadmin@test.com",
        password: "SuperAdmin@123",
        adminLevel: "super_admin",
        permissions: ["manage_users", "manage_admins", "manage_categories"],
        managedSections: ["all"],
      };

      const response = await request(app)
        .post("/api/v1/admin/create")
        .send(adminData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.admin.email).toBe(adminData.email);
      expect(response.body.data.admin.adminLevel).toBe("super_admin");

      superAdminId = response.body.data.admin._id;
    });

    it("should login super admin and return token", async () => {
      // First create super admin
      await Admin.create({
        fullname: "Super Admin",
        email: "superadmin@test.com",
        password: "SuperAdmin@123",
        adminLevel: "super_admin",
        permissions: ["manage_users", "manage_admins", "manage_categories"],
        managedSections: ["all"],
      });

      const loginData = {
        email: "superadmin@test.com",
        password: "SuperAdmin@123",
      };

      const response = await request(app)
        .post("/api/v1/admin/login")
        .send(loginData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.admin.email).toBe(loginData.email);
      expect(response.body.data.accessToken).toBeDefined();

      superAdminToken = response.body.data.accessToken;
    });

    it("should reject login with wrong credentials", async () => {
      const loginData = {
        email: "superadmin@test.com",
        password: "wrongpassword",
      };

      const response = await request(app)
        .post("/api/v1/admin/login")
        .send(loginData)
        .expect(401);

      expect(response.body.success).toBe(false);
    });
  });

  describe("Admin Management (Protected Routes)", () => {
    beforeEach(async () => {
      // Create and login super admin for protected route tests
      const superAdmin = await Admin.create({
        fullname: "Super Admin",
        email: "superadmin@test.com",
        password: "SuperAdmin@123",
        adminLevel: "super_admin",
        permissions: ["manage_users", "manage_admins", "manage_categories"],
        managedSections: ["all"],
      });

      const loginResponse = await request(app)
        .post("/api/v1/admin/login")
        .send({
          email: "superadmin@test.com",
          password: "SuperAdmin@123",
        });

      superAdminToken = loginResponse.body.data.accessToken;
    });

    it("should get admin profile", async () => {
      const response = await request(app)
        .get("/api/v1/admin/profile")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.email).toBe("superadmin@test.com");
    });

    it("should update admin profile", async () => {
      const updateData = {
        fullname: "Updated Super Admin",
      };

      const response = await request(app)
        .patch("/api/v1/admin/profile")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.fullname).toBe(updateData.fullname);
    });

    it("should create a new admin (manager level)", async () => {
      const newAdminData = {
        fullname: "Manager Admin",
        email: "manager@test.com",
        password: "Manager@123",
        adminLevel: "manager",
        permissions: ["manage_categories"],
        managedSections: ["categories"],
      };

      const response = await request(app)
        .post("/api/v1/admin/create")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send(newAdminData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.admin.email).toBe(newAdminData.email);
      expect(response.body.data.admin.adminLevel).toBe("manager");
    });

    it("should get all admins", async () => {
      // Create additional admin for testing
      await Admin.create({
        fullname: "Manager Admin",
        email: "manager@test.com",
        password: "Manager@123",
        adminLevel: "manager",
        permissions: ["manage_categories"],
        managedSections: ["categories"],
      });

      const response = await request(app)
        .get("/api/v1/admin/all")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.admins.length).toBeGreaterThan(1);
    });

    it("should require authentication for protected routes", async () => {
      const response = await request(app)
        .get("/api/v1/admin/profile")
        .expect(401);

      expect(response.body.success).toBe(false);
    });

    it("should logout admin", async () => {
      const response = await request(app)
        .post("/api/v1/admin/logout")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain("logged out");
    });
  });

  describe("Admin Permissions", () => {
    let managerToken;

    beforeEach(async () => {
      // Create super admin
      await Admin.create({
        fullname: "Super Admin",
        email: "superadmin@test.com",
        password: "SuperAdmin@123",
        adminLevel: "super_admin",
        permissions: ["manage_users", "manage_admins", "manage_categories"],
        managedSections: ["all"],
      });

      // Create manager with limited permissions
      await Admin.create({
        fullname: "Manager Admin",
        email: "manager@test.com",
        password: "Manager@123",
        adminLevel: "manager",
        permissions: ["manage_categories"],
        managedSections: ["categories"],
      });

      // Login manager
      const managerLogin = await request(app).post("/api/v1/admin/login").send({
        email: "manager@test.com",
        password: "Manager@123",
      });

      managerToken = managerLogin.body.data.accessToken;
    });

    it("should deny access to admin creation for managers", async () => {
      const newAdminData = {
        fullname: "New Admin",
        email: "newadmin@test.com",
        password: "NewAdmin@123",
      };

      const response = await request(app)
        .post("/api/v1/admin/create")
        .set("Authorization", `Bearer ${managerToken}`)
        .send(newAdminData)
        .expect(403);

      expect(response.body.success).toBe(false);
    });

    it("should allow manager to access their profile", async () => {
      const response = await request(app)
        .get("/api/v1/admin/profile")
        .set("Authorization", `Bearer ${managerToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.email).toBe("manager@test.com");
    });
  });

  describe("Admin Validation", () => {
    it("should validate required fields during admin creation", async () => {
      const invalidAdminData = {
        email: "invalid@test.com",
        // Missing required fields
      };

      const response = await request(app)
        .post("/api/v1/admin/create")
        .send(invalidAdminData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it("should validate email format", async () => {
      const invalidAdminData = {
        fullname: "Test Admin",
        email: "invalid-email",
        password: "Test@123",
      };

      const response = await request(app)
        .post("/api/v1/admin/create")
        .send(invalidAdminData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it("should prevent duplicate email registration", async () => {
      const adminData = {
        fullname: "Test Admin",
        email: "test@test.com",
        password: "Test@123",
      };

      // Create first admin
      await request(app)
        .post("/api/v1/admin/create")
        .send(adminData)
        .expect(201);

      // Try to create duplicate
      const response = await request(app)
        .post("/api/v1/admin/create")
        .send(adminData)
        .expect(409);

      expect(response.body.success).toBe(false);
    });
  });
});
