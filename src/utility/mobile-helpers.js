/**
 * Utility functions for French mobile number validation and formatting
 */

/**
 * Validate if a mobile number is a valid French mobile number
 * @param {string} mobile - Mobile number to validate
 * @returns {boolean} True if valid French mobile number
 */
export const isValidFrenchMobile = (mobile) => {
  if (!mobile) return false;

  // French mobile number validation
  // Accepts: +33 6/7 formats and 06/07 formats
  // Supports formats: +33 6/7 XX XX XX XX, 06/07 XX XX XX XX, +33-6/7-XX-XX-XX-XX, 06/07-XX-XX-XX-XX
  const FRENCH_MOBILE_REGEX = /^(?:\+33[\s\-]?[67]|0[67])(?:[\s\-]?\d{2}){4}$/;
  return FRENCH_MOBILE_REGEX.test(mobile);
};

/**
 * Normalize French mobile number to standard format
 * @param {string} mobile - Raw mobile number input
 * @returns {string} Normalized mobile number (06/07 format)
 */
export const normalizeFrenchMobile = (mobile) => {
  if (!mobile) return "";

  // Remove all spaces, dashes, and dots
  let cleaned = mobile.replace(/[\s\-\.]/g, "");

  // If starts with +33, convert to national format
  if (cleaned.startsWith("+33")) {
    cleaned = "0" + cleaned.substring(3);
  }

  // Ensure it starts with 0 for national format
  if (!cleaned.startsWith("0")) {
    cleaned = "0" + cleaned;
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

  // Format as 06 12 34 56 78
  if (normalized.length === 10 && normalized.startsWith("0")) {
    return `${normalized.substring(0, 2)} ${normalized.substring(2, 4)} ${normalized.substring(4, 6)} ${normalized.substring(6, 8)} ${normalized.substring(8, 10)}`;
  }

  return mobile;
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

  // Add international format (+33)
  if (normalized.startsWith("0")) {
    const internationalFormat = "+33" + normalized.substring(1);
    queries.push(internationalFormat);
  }

  // Add formatted versions
  const formatted = formatFrenchMobileForDisplay(mobile);
  if (formatted !== normalized && formatted !== mobile) {
    queries.push(formatted);
  }

  // Add original input if different
  if (mobile !== normalized) {
    queries.push(mobile);
  }

  return [...new Set(queries)]; // Remove duplicates
};
