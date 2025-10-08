import { Provider } from "../users/schema/provider.model.js";
import { User } from "../users/schema/user.model.js";
import { ApiError } from "../utility/api-error.js";

// Middleware to check if user has active premium membership
const requirePremiumMembership = async (req, res, next) => {
  try {
    const userId = req.user?._id;
    const userType = req.user?.role;

    if (!userId || !userType) {
      throw new ApiError(401, "Authentication required");
    }

    // Get user model based on role
    const UserModel = userType === "user" ? User : Provider;
    const user = await UserModel.findById(userId);

    if (!user) {
      throw new ApiError(404, "User not found");
    }

    // Check premium membership status
    const isActive = user.checkPremiumMembershipStatus();

    if (!isActive) {
      throw new ApiError(
        403,
        "Premium membership required to access this feature"
      );
    }

    // Add premium status to request object
    req.premiumStatus = {
      isPremiumMember: user.isPremiumMember,
      expiryDate: user.premiumMembershipExpiry,
      daysRemaining: user.getPremiumMembershipDaysRemaining(),
    };

    next();
  } catch (error) {
    next(error);
  }
};

// Middleware to check premium membership and provide different access levels
const checkPremiumMembership = async (req, res, next) => {
  try {
    const userId = req.user?._id;
    const userType = req.user?.role;

    if (!userId || !userType) {
      // If no user, set as non-premium and continue
      req.premiumStatus = {
        isPremiumMember: false,
        isActive: false,
        expiryDate: null,
        daysRemaining: 0,
      };
      return next();
    }

    // Get user model based on role
    const UserModel = userType === "user" ? User : Provider;
    const user = await UserModel.findById(userId);

    if (!user) {
      req.premiumStatus = {
        isPremiumMember: false,
        isActive: false,
        expiryDate: null,
        daysRemaining: 0,
      };
      return next();
    }

    // Check premium membership status
    const isActive = user.checkPremiumMembershipStatus();

    // Add premium status to request object
    req.premiumStatus = {
      isPremiumMember: user.isPremiumMember,
      isActive: isActive,
      expiryDate: user.premiumMembershipExpiry,
      daysRemaining: user.getPremiumMembershipDaysRemaining(),
    };

    next();
  } catch (error) {
    next(error);
  }
};

// Middleware to warn users about premium features without blocking access
const warnPremiumFeature = (featureName) => {
  return async (req, res, next) => {
    try {
      const userId = req.user?._id;
      const userType = req.user?.role;

      if (userId && userType) {
        const UserModel = userType === "user" ? User : Provider;
        const user = await UserModel.findById(userId);

        if (user) {
          const isActive = user.checkPremiumMembershipStatus();

          if (!isActive) {
            // Add warning to response headers
            res.set(
              "X-Premium-Feature-Warning",
              `Upgrade to premium to unlock ${featureName} features`
            );
            res.set("X-Premium-Status", "inactive");
          } else {
            res.set("X-Premium-Status", "active");
          }
        }
      }

      next();
    } catch (error) {
      // Don't block request if premium check fails
      next();
    }
  };
};

// Middleware for provider-specific premium features
const requireProviderPremium = async (req, res, next) => {
  try {
    const userId = req.user?._id;
    const userType = req.user?.role;

    if (userType !== "provider") {
      throw new ApiError(403, "This feature is only available for providers");
    }

    if (!userId) {
      throw new ApiError(401, "Authentication required");
    }

    const provider = await Provider.findById(userId);
    if (!provider) {
      throw new ApiError(404, "Provider not found");
    }

    const isActive = provider.checkPremiumMembershipStatus();

    if (!isActive) {
      throw new ApiError(
        403,
        "Premium provider membership required to access this feature"
      );
    }

    req.premiumStatus = {
      isPremiumMember: provider.isPremiumMember,
      expiryDate: provider.premiumMembershipExpiry,
      daysRemaining: provider.getPremiumMembershipDaysRemaining(),
    };

    next();
  } catch (error) {
    next(error);
  }
};

// Middleware for user-specific premium features
const requireUserPremium = async (req, res, next) => {
  try {
    const userId = req.user?._id;
    const userType = req.user?.role;

    if (userType !== "user") {
      throw new ApiError(403, "This feature is only available for users");
    }

    if (!userId) {
      throw new ApiError(401, "Authentication required");
    }

    const user = await User.findById(userId);
    if (!user) {
      throw new ApiError(404, "User not found");
    }

    const isActive = user.checkPremiumMembershipStatus();

    if (!isActive) {
      throw new ApiError(
        403,
        "Premium user membership required to access this feature"
      );
    }

    req.premiumStatus = {
      isPremiumMember: user.isPremiumMember,
      expiryDate: user.premiumMembershipExpiry,
      daysRemaining: user.getPremiumMembershipDaysRemaining(),
    };

    next();
  } catch (error) {
    next(error);
  }
};

// Utility function to check premium membership in controllers
const checkUserPremiumStatus = async (userId, userType) => {
  try {
    const UserModel = userType === "user" ? User : Provider;
    const user = await UserModel.findById(userId);

    if (!user) {
      return {
        isPremiumMember: false,
        isActive: false,
        expiryDate: null,
        daysRemaining: 0,
      };
    }

    const isActive = user.checkPremiumMembershipStatus();

    return {
      isPremiumMember: user.isPremiumMember,
      isActive: isActive,
      expiryDate: user.premiumMembershipExpiry,
      daysRemaining: user.getPremiumMembershipDaysRemaining(),
    };
  } catch (error) {
    console.error("Error checking premium status:", error);
    return {
      isPremiumMember: false,
      isActive: false,
      expiryDate: null,
      daysRemaining: 0,
    };
  }
};

export {
  checkPremiumMembership,
  checkUserPremiumStatus,
  requirePremiumMembership,
  requireProviderPremium,
  requireUserPremium,
  warnPremiumFeature,
};
