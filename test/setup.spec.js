import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";

// Test environment setup
describe("Test Environment Setup", () => {
  beforeAll(async () => {
    // Set test environment
    process.env.NODE_ENV = "test";

    // Set test database URI
    if (!process.env.MONGODB_URI_TEST) {
      process.env.MONGODB_URI_TEST =
        "mongodb://localhost:27017/dalilarehan-test";
    }

    // Set JWT secrets for testing
    if (!process.env.ACCESS_TOKEN_SECRET) {
      process.env.ACCESS_TOKEN_SECRET = "test-access-token-secret";
    }

    if (!process.env.REFRESH_TOKEN_SECRET) {
      process.env.REFRESH_TOKEN_SECRET = "test-refresh-token-secret";
    }

    // Set test token expiry
    if (!process.env.ACCESS_TOKEN_EXPIRY) {
      process.env.ACCESS_TOKEN_EXPIRY = "15m";
    }

    if (!process.env.REFRESH_TOKEN_EXPIRY) {
      process.env.REFRESH_TOKEN_EXPIRY = "7d";
    }
  });

  afterAll(async () => {
    // Clean up test environment
    delete process.env.MONGODB_URI_TEST;
  });

  it("should have test environment configured", () => {
    expect(process.env.NODE_ENV).toBe("test");
    expect(process.env.MONGODB_URI_TEST).toBeDefined();
    expect(process.env.ACCESS_TOKEN_SECRET).toBeDefined();
    expect(process.env.REFRESH_TOKEN_SECRET).toBeDefined();
  });

  it("should have JWT secrets configured for testing", () => {
    expect(process.env.ACCESS_TOKEN_SECRET).toBe("test-access-token-secret");
    expect(process.env.REFRESH_TOKEN_SECRET).toBe("test-refresh-token-secret");
  });

  it("should have token expiry configured", () => {
    expect(process.env.ACCESS_TOKEN_EXPIRY).toBe("15m");
    expect(process.env.REFRESH_TOKEN_EXPIRY).toBe("7d");
  });
});
