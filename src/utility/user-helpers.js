import { Provider } from "../users/schema/provider.model.js";
import { User } from "../users/schema/user.model.js";

/**
 * Utility functions for user type detection and management
 */

// Check if a user is a provider by email
export const isProvider = async (email) => {
  const provider = await Provider.findOne({ email });
  return !!provider;
};

// Check if a user is a regular user by email
export const isUser = async (email) => {
  const user = await User.findOne({ email });
  return !!user;
};

// Get user type and data by email
export const getUserByEmail = async (email) => {
  // Check provider first (since providers are also users)
  const provider = await Provider.findOne({ email });
  if (provider) {
    return { userType: "provider", user: provider };
  }

  const user = await User.findOne({ email });
  if (user) {
    return { userType: "user", user: user };
  }

  return { userType: null, user: null };
};

// Get user type and data by ID
export const getUserById = async (userId, userType = null) => {
  if (userType === "provider") {
    const provider = await Provider.findById(userId);
    return { userType: "provider", user: provider };
  } else if (userType === "user") {
    const user = await User.findById(userId);
    return { userType: "user", user: user };
  } else {
    // Auto-detect by trying both
    const provider = await Provider.findById(userId);
    if (provider) {
      return { userType: "provider", user: provider };
    }

    const user = await User.findById(userId);
    if (user) {
      return { userType: "user", user: user };
    }

    return { userType: null, user: null };
  }
};

// Check if current request user is a provider
export const isRequestUserProvider = (req) => {
  return req.user?.role === "provider";
};

// Check if current request user is a regular user
export const isRequestUserRegular = (req) => {
  return req.user?.role === "user";
};

// Get the appropriate User model based on type
export const getUserModel = (userType) => {
  return userType === "provider" ? Provider : User;
};
