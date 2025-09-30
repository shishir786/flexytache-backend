/**
 * Utility functions for French mobile number handling
 */

/**
 * Normalize French mobile number to standard format
 * @param {string} mobile - Raw mobile number input
 * @returns {string} Normalized mobile number (+33 format)
 */
export const normalizeFrenchMobile = (mobile) => {
  if (!mobile) return "";

  // Remove all spaces, dashes, and dots
  let cleaned = mobile.replace(/[\s\-\.]/g, "");

  // If starts with 0, replace with +33
  if (cleaned.startsWith("0")) {
    cleaned = "+33" + cleaned.substring(1);
  }

  // If doesn't start with +33, add it (assuming French number)
  if (!cleaned.startsWith("+33")) {
    cleaned = "+33" + cleaned;
  }

  return cleaned;
};

/**
 * Format French mobile number for display
 * @param {string} mobile - Normalized mobile number
 * @returns {string} Formatted mobile number for display
 */
export const formatFrenchMobileForDisplay = (mobile) => {
  if (!mobile) return "";

  const normalized = normalizeFrenchMobile(mobile);

  // Format as +33 6 12 34 56 78
  if (normalized.startsWith("+33")) {
    const digits = normalized.substring(3);
    return `+33 ${digits.charAt(0)} ${digits.substring(1, 3)} ${digits.substring(3, 5)} ${digits.substring(5, 7)} ${digits.substring(7, 9)}`;
  }

  return mobile;
};

/**
 * Validate French mobile number format
 * @param {string} mobile - Mobile number to validate
 * @returns {boolean} True if valid French mobile number
 */
export const isValidFrenchMobile = (mobile) => {
  if (!mobile) return false;

  // French mobile number validation
  // Accepts: +33 6/7 formats and 06/07 formats
  // French mobile number regex
  // Supports formats: +33 6/7 XX XX XX XX, 06/07 XX XX XX XX, +33-6/7-XX-XX-XX-XX, 06/07-XX-XX-XX-XX
  const FRENCH_MOBILE_REGEX = /^(?:\+33[\s\-]?[67]|0[67])(?:[\s\-]?\d{2}){4}$/;
  return frenchMobileRegex.test(mobile);
};

/**
 * Get search queries for mobile number (handles different formats)
 * @param {string} mobile - Mobile number to search
 * @returns {array} Array of possible mobile formats to search
 */
export const getMobileSearchQueries = (mobile) => {
  if (!mobile) return [];

  const normalized = normalizeFrenchMobile(mobile);
  const queries = [normalized];

  // Add national format (06/07)
  if (normalized.startsWith("+33")) {
    const nationalFormat = "0" + normalized.substring(3);
    queries.push(nationalFormat);
  }

  // Add formatted version
  const formatted = formatFrenchMobileForDisplay(mobile);
  if (formatted !== normalized && formatted !== mobile) {
    queries.push(formatted);
  }

  return [...new Set(queries)]; // Remove duplicates
};
