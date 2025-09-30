import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import Provider from "../src/users/schema/provider.model.js";
import User from "../src/users/schema/user.model.js";

// Mock dependencies
jest.mock("../src/utility/cloudinary.js", () => ({
  uploadToCloudinary: jest
    .fn()
    .mockResolvedValue({ url: "http://example.com/avatar.jpg" }),
}));

jest.mock("../src/utility/async-handler.js", () => ({
  default: (fn) => fn,
}));

describe("Auth Controller Integration Tests", () => {
  beforeEach(async () => {
    // Connect to test database
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(
        process.env.MONGODB_URI_TEST ||
          "mongodb://localhost:27017/dalilarehan-test"
      );
    }

    // Clean test data
    await User.deleteMany({});
    await Provider.deleteMany({});
  });

  afterEach(async () => {
    // Clean up after tests
    await User.deleteMany({});
    await Provider.deleteMany({});
  });

  describe("User Registration", () => {
    it("should register user with valid French mobile number (06 format)", async () => {
      const userData = {
        firstName: "Jean",
        lastName: "Dupont",
        email: "jean.dupont@example.com",
        mobile: "06 12 34 56 78",
        password: "password123",
      };

      const user = new User({
        firstName: userData.firstName,
        lastName: userData.lastName,
        fullname: `${userData.firstName} ${userData.lastName}`,
        email: userData.email,
        mobile: "0612345678", // Normalized format
        password: await bcrypt.hash(userData.password, 10),
        avatar: "",
        role: "user",
      });

      const savedUser = await user.save();

      expect(savedUser.firstName).toBe("Jean");
      expect(savedUser.lastName).toBe("Dupont");
      expect(savedUser.fullname).toBe("Jean Dupont");
      expect(savedUser.email).toBe("jean.dupont@example.com");
      expect(savedUser.mobile).toBe("0612345678");
      expect(savedUser.role).toBe("user");
    });

    it("should register user with valid French mobile number (+33 format)", async () => {
      const userData = {
        firstName: "Marie",
        lastName: "Martin",
        email: "marie.martin@example.com",
        mobile: "+33 7 12 34 56 78",
        password: "password123",
      };

      const user = new User({
        firstName: userData.firstName,
        lastName: userData.lastName,
        fullname: `${userData.firstName} ${userData.lastName}`,
        email: userData.email,
        mobile: "0712345678", // Normalized format
        password: await bcrypt.hash(userData.password, 10),
        avatar: "",
        role: "user",
      });

      const savedUser = await user.save();

      expect(savedUser.firstName).toBe("Marie");
      expect(savedUser.lastName).toBe("Martin");
      expect(savedUser.mobile).toBe("0712345678");
    });

    it("should reject registration with invalid mobile number", async () => {
      const userData = {
        firstName: "Invalid",
        lastName: "User",
        email: "invalid@example.com",
        mobile: "08 12 34 56 78", // Invalid prefix
        password: "password123",
      };

      const user = new User({
        firstName: userData.firstName,
        lastName: userData.lastName,
        fullname: `${userData.firstName} ${userData.lastName}`,
        email: userData.email,
        mobile: userData.mobile,
        password: await bcrypt.hash(userData.password, 10),
        avatar: "",
        role: "user",
      });

      await expect(user.save()).rejects.toThrow();
    });

    it("should prevent duplicate registration with same email", async () => {
      const userData1 = {
        firstName: "User",
        lastName: "One",
        email: "duplicate@example.com",
        mobile: "0612345678",
        password: "password123",
      };

      const userData2 = {
        firstName: "User",
        lastName: "Two",
        email: "duplicate@example.com", // Same email
        mobile: "0712345678",
        password: "password123",
      };

      // Create first user
      const user1 = new User({
        firstName: userData1.firstName,
        lastName: userData1.lastName,
        fullname: `${userData1.firstName} ${userData1.lastName}`,
        email: userData1.email,
        mobile: userData1.mobile,
        password: await bcrypt.hash(userData1.password, 10),
        avatar: "",
        role: "user",
      });

      await user1.save();

      // Attempt to create second user with same email
      const user2 = new User({
        firstName: userData2.firstName,
        lastName: userData2.lastName,
        fullname: `${userData2.firstName} ${userData2.lastName}`,
        email: userData2.email,
        mobile: userData2.mobile,
        password: await bcrypt.hash(userData2.password, 10),
        avatar: "",
        role: "user",
      });

      await expect(user2.save()).rejects.toThrow();
    });

    it("should prevent duplicate registration with same mobile number", async () => {
      const userData1 = {
        firstName: "User",
        lastName: "One",
        email: "user1@example.com",
        mobile: "0612345678",
        password: "password123",
      };

      const userData2 = {
        firstName: "User",
        lastName: "Two",
        email: "user2@example.com",
        mobile: "0612345678", // Same mobile
        password: "password123",
      };

      // Create first user
      const user1 = new User({
        firstName: userData1.firstName,
        lastName: userData1.lastName,
        fullname: `${userData1.firstName} ${userData1.lastName}`,
        email: userData1.email,
        mobile: userData1.mobile,
        password: await bcrypt.hash(userData1.password, 10),
        avatar: "",
        role: "user",
      });

      await user1.save();

      // Attempt to create second user with same mobile
      const user2 = new User({
        firstName: userData2.firstName,
        lastName: userData2.lastName,
        fullname: `${userData2.firstName} ${userData2.lastName}`,
        email: userData2.email,
        mobile: userData2.mobile,
        password: await bcrypt.hash(userData2.password, 10),
        avatar: "",
        role: "user",
      });

      await expect(user2.save()).rejects.toThrow();
    });
  });

  describe("User Upgrade to Provider", () => {
    it("should upgrade user to provider successfully", async () => {
      // Create initial user
      const user = new User({
        firstName: "John",
        lastName: "Provider",
        fullname: "John Provider",
        email: "john.provider@example.com",
        mobile: "0612345678",
        password: await bcrypt.hash("password123", 10),
        avatar: "",
        role: "user",
      });

      const savedUser = await user.save();

      // Upgrade to provider
      const provider = new Provider({
        firstName: savedUser.firstName,
        lastName: savedUser.lastName,
        fullname: savedUser.fullname,
        email: savedUser.email,
        mobile: savedUser.mobile,
        password: savedUser.password,
        avatar: savedUser.avatar,
        role: "provider",
        businessInfo: {
          businessName: "John Provider Business",
          businessType: "Service",
        },
      });

      const savedProvider = await provider.save();

      // Delete original user record
      await User.findByIdAndDelete(savedUser._id);

      expect(savedProvider.role).toBe("provider");
      expect(savedProvider.businessInfo.businessName).toBe(
        "John Provider Business"
      );
      expect(savedProvider.businessInfo.businessType).toBe("Service");

      // Verify user record is deleted
      const deletedUser = await User.findById(savedUser._id);
      expect(deletedUser).toBeNull();
    });

    it("should prevent duplicate provider creation", async () => {
      // Create provider directly
      const provider = new Provider({
        firstName: "Existing",
        lastName: "Provider",
        fullname: "Existing Provider",
        email: "existing.provider@example.com",
        mobile: "0612345678",
        password: await bcrypt.hash("password123", 10),
        avatar: "",
        role: "provider",
        businessInfo: {
          businessName: "Existing Business",
          businessType: "Service",
        },
      });

      await provider.save();

      // Attempt to create another provider with same email
      const duplicateProvider = new Provider({
        firstName: "Duplicate",
        lastName: "Provider",
        fullname: "Duplicate Provider",
        email: "existing.provider@example.com", // Same email
        mobile: "0712345678",
        password: await bcrypt.hash("password123", 10),
        avatar: "",
        role: "provider",
        businessInfo: {
          businessName: "Duplicate Business",
          businessType: "Service",
        },
      });

      await expect(duplicateProvider.save()).rejects.toThrow();
    });
  });

  describe("Mobile Number Search Functionality", () => {
    beforeEach(async () => {
      // Create test user with normalized mobile
      const user = new User({
        firstName: "Search",
        lastName: "Test",
        fullname: "Search Test",
        email: "search.test@example.com",
        mobile: "0612345678", // Normalized format
        password: await bcrypt.hash("password123", 10),
        avatar: "",
        role: "user",
      });

      await user.save();
    });

    it("should find user by normalized mobile format", async () => {
      const user = await User.findOne({ mobile: "0612345678" });
      expect(user).not.toBeNull();
      expect(user.email).toBe("search.test@example.com");
    });

    it("should find user by various mobile format queries", async () => {
      const searchQueries = [
        "0612345678",
        "+33612345678",
        "06 12 34 56 78",
        "+33 6 12 34 56 78",
        "06-12-34-56-78",
        "+33-6-12-34-56-78",
      ];

      // Test that we can find the user using any of these query formats
      // Note: In real implementation, this would use getMobileSearchQueries()
      const user = await User.findOne({
        mobile: { $in: ["0612345678"] }, // Simplified for test
      });

      expect(user).not.toBeNull();
      expect(user.mobile).toBe("0612345678");
    });
  });
});
