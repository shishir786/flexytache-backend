/**
 * Utility functions for handling name transformations
 */

/**
 * Combine first name and last name into full name
 * @param {string} firstName
 * @param {string} lastName
 * @returns {string} Combined full name
 */
export const combineNames = (firstName, lastName) => {
  return `${firstName?.trim() || ""} ${lastName?.trim() || ""}`.trim();
};

/**
 * Extract first name and last name from full name
 * @param {string} fullname
 * @returns {object} Object with firstName and lastName
 */
export const extractNames = (fullname) => {
  if (!fullname) return { firstName: "", lastName: "" };

  const parts = fullname.trim().split(" ");
  const firstName = parts[0] || "";
  const lastName = parts.slice(1).join(" ") || "";

  return { firstName, lastName };
};

/**
 * Format user object to include firstName and lastName for frontend
 * @param {object} user User object with fullname
 * @returns {object} User object with firstName, lastName, and fullname
 */
export const formatUserForResponse = (user) => {
  if (!user) return null;

  const userObj = user.toObject ? user.toObject() : user;
  const { firstName, lastName } = extractNames(userObj.fullname);

  return {
    ...userObj,
    firstName,
    lastName,
  };
};
