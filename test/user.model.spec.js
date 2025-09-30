import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import mongoose from "mongoose";
import User from "../src/users/schema/user.model.js";

describe("User Model Schema Validation", () => {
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
  });

  afterEach(async () => {
    // Clean up after tests
    await User.deleteMany({});
  });

  describe("French Mobile Number Validation", () => {
    const validUserData = {
      firstName: "Test",
      lastName: "User",
      fullname: "Test User",
      email: "test@example.com",
      password: "password123",
      avatar: "",
      role: "user",
    };

    it("should accept valid French mobile numbers with 06 prefix", async () => {
      const validMobiles = ["06 12 34 56 78", "0612345678", "06-12-34-56-78"];

      for (const mobile of validMobiles) {
        const user = new User({
          ...validUserData,
          email: `test${Date.now()}@example.com`, // Unique email
          mobile,
        });

        await expect(user.save()).resolves.toBeTruthy();
        await User.findByIdAndDelete(user._id); // Clean up
      }
    });

    it("should accept valid French mobile numbers with 07 prefix", async () => {
      const validMobiles = ["07 12 34 56 78", "0712345678", "07-12-34-56-78"];

      for (const mobile of validMobiles) {
        const user = new User({
          ...validUserData,
          email: `test${Date.now()}@example.com`, // Unique email
          mobile,
        });

        await expect(user.save()).resolves.toBeTruthy();
        await User.findByIdAndDelete(user._id); // Clean up
      }
    });

    it("should accept valid French mobile numbers with +33 6 prefix", async () => {
      const validMobiles = [
        "+33 6 12 34 56 78",
        "+33612345678",
        "+33-6-12-34-56-78",
      ];

      for (const mobile of validMobiles) {
        const user = new User({
          ...validUserData,
          email: `test${Date.now()}@example.com`, // Unique email
          mobile,
        });

        await expect(user.save()).resolves.toBeTruthy();
        await User.findByIdAndDelete(user._id); // Clean up
      }
    });

    it("should accept valid French mobile numbers with +33 7 prefix", async () => {
      const validMobiles = [
        "+33 7 12 34 56 78",
        "+33712345678",
        "+33-7-12-34-56-78",
      ];

      for (const mobile of validMobiles) {
        const user = new User({
          ...validUserData,
          email: `test${Date.now()}@example.com`, // Unique email
          mobile,
        });

        await expect(user.save()).resolves.toBeTruthy();
        await User.findByIdAndDelete(user._id); // Clean up
      }
    });

    it("should reject invalid French mobile numbers with wrong prefixes", async () => {
      const invalidMobiles = [
        "05 12 34 56 78", // Wrong prefix
        "08 12 34 56 78", // Wrong prefix
        "09 12 34 56 78", // Wrong prefix
        "+33 5 12 34 56 78", // Wrong prefix with +33
        "+33 8 12 34 56 78", // Wrong prefix with +33
      ];

      for (const mobile of invalidMobiles) {
        const user = new User({
          ...validUserData,
          email: `test${Date.now()}@example.com`, // Unique email
          mobile,
        });

        await expect(user.save()).rejects.toThrow();
      }
    });

    it("should reject invalid French mobile numbers with wrong country codes", async () => {
      const invalidMobiles = [
        "+1 6 12 34 56 78", // US country code
        "+44 6 12 34 56 78", // UK country code
        "+49 6 12 34 56 78", // Germany country code
      ];

      for (const mobile of invalidMobiles) {
        const user = new User({
          ...validUserData,
          email: `test${Date.now()}@example.com`, // Unique email
          mobile,
        });

        await expect(user.save()).rejects.toThrow();
      }
    });

    it("should reject invalid French mobile numbers with wrong lengths", async () => {
      const invalidMobiles = [
        "06 12 34 56", // Too short
        "06 12 34 56 78 90", // Too long
        "+33 6 12 34 56", // Too short with +33
        "+33 6 12 34 56 78 90", // Too long with +33
      ];

      for (const mobile of invalidMobiles) {
        const user = new User({
          ...validUserData,
          email: `test${Date.now()}@example.com`, // Unique email
          mobile,
        });

        await expect(user.save()).rejects.toThrow();
      }
    });

    it("should reject completely invalid mobile number formats", async () => {
      const invalidMobiles = [
        "not-a-number",
        "123abc456",
        "",
        " ",
        "abcdefghij",
      ];

      for (const mobile of invalidMobiles) {
        const user = new User({
          ...validUserData,
          email: `test${Date.now()}@example.com`, // Unique email
          mobile,
        });

        await expect(user.save()).rejects.toThrow();
      }
    });
  });

  describe("Required Fields Validation", () => {
    it("should require firstName field", async () => {
      const user = new User({
        lastName: "User",
        fullname: "Test User",
        email: "test@example.com",
        mobile: "0612345678",
        password: "password123",
        avatar: "",
        role: "user",
        // firstName missing
      });

      await expect(user.save()).rejects.toThrow();
    });

    it("should require lastName field", async () => {
      const user = new User({
        firstName: "Test",
        fullname: "Test User",
        email: "test@example.com",
        mobile: "0612345678",
        password: "password123",
        avatar: "",
        role: "user",
        // lastName missing
      });

      await expect(user.save()).rejects.toThrow();
    });

    it("should require email field", async () => {
      const user = new User({
        firstName: "Test",
        lastName: "User",
        fullname: "Test User",
        mobile: "0612345678",
        password: "password123",
        avatar: "",
        role: "user",
        // email missing
      });

      await expect(user.save()).rejects.toThrow();
    });

    it("should require mobile field", async () => {
      const user = new User({
        firstName: "Test",
        lastName: "User",
        fullname: "Test User",
        email: "test@example.com",
        password: "password123",
        avatar: "",
        role: "user",
        // mobile missing
      });

      await expect(user.save()).rejects.toThrow();
    });

    it("should require password field", async () => {
      const user = new User({
        firstName: "Test",
        lastName: "User",
        fullname: "Test User",
        email: "test@example.com",
        mobile: "0612345678",
        avatar: "",
        role: "user",
        // password missing
      });

      await expect(user.save()).rejects.toThrow();
    });
  });

  describe("Unique Constraints", () => {
    it("should enforce unique email constraint", async () => {
      const user1 = new User({
        firstName: "User",
        lastName: "One",
        fullname: "User One",
        email: "duplicate@example.com",
        mobile: "0612345678",
        password: "password123",
        avatar: "",
        role: "user",
      });

      await user1.save();

      const user2 = new User({
        firstName: "User",
        lastName: "Two",
        fullname: "User Two",
        email: "duplicate@example.com", // Same email
        mobile: "0712345678",
        password: "password123",
        avatar: "",
        role: "user",
      });

      await expect(user2.save()).rejects.toThrow();
    });

    it("should enforce unique mobile constraint", async () => {
      const user1 = new User({
        firstName: "User",
        lastName: "One",
        fullname: "User One",
        email: "user1@example.com",
        mobile: "0612345678",
        password: "password123",
        avatar: "",
        role: "user",
      });

      await user1.save();

      const user2 = new User({
        firstName: "User",
        lastName: "Two",
        fullname: "User Two",
        email: "user2@example.com",
        mobile: "0612345678", // Same mobile
        password: "password123",
        avatar: "",
        role: "user",
      });

      await expect(user2.save()).rejects.toThrow();
    });
  });
});
