import { describe, expect, it } from "@jest/globals";
import {
  formatFrenchMobileForDisplay,
  getMobileSearchQueries,
  isValidFrenchMobile,
  normalizeFrenchMobile,
} from "../src/utility/mobile-helpers.js";

describe("Mobile Helpers", () => {
  describe("isValidFrenchMobile", () => {
    it("should validate French mobile numbers with +33 prefix and spaces", () => {
      expect(isValidFrenchMobile("+33 6 12 34 56 78")).toBe(true);
      expect(isValidFrenchMobile("+33 7 12 34 56 78")).toBe(true);
    });

    it("should validate French mobile numbers with +33 prefix without spaces", () => {
      expect(isValidFrenchMobile("+33612345678")).toBe(true);
      expect(isValidFrenchMobile("+33712345678")).toBe(true);
    });

    it("should validate French mobile numbers with 06/07 prefix and spaces", () => {
      expect(isValidFrenchMobile("06 12 34 56 78")).toBe(true);
      expect(isValidFrenchMobile("07 12 34 56 78")).toBe(true);
    });

    it("should validate French mobile numbers with 06/07 prefix without spaces", () => {
      expect(isValidFrenchMobile("0612345678")).toBe(true);
      expect(isValidFrenchMobile("0712345678")).toBe(true);
    });

    it("should validate French mobile numbers with dashes", () => {
      expect(isValidFrenchMobile("06-12-34-56-78")).toBe(true);
      expect(isValidFrenchMobile("07-12-34-56-78")).toBe(true);
      expect(isValidFrenchMobile("+33-6-12-34-56-78")).toBe(true);
      expect(isValidFrenchMobile("+33-7-12-34-56-78")).toBe(true);
    });

    it("should reject invalid French mobile numbers", () => {
      expect(isValidFrenchMobile("+33 5 12 34 56 78")).toBe(false); // Wrong first digit
      expect(isValidFrenchMobile("08 12 34 56 78")).toBe(false); // Wrong prefix
      expect(isValidFrenchMobile("+33 6 12 34 56")).toBe(false); // Too short
      expect(isValidFrenchMobile("+1 6 12 34 56 78")).toBe(false); // Wrong country code
      expect(isValidFrenchMobile("not-a-number")).toBe(false); // Invalid format
      expect(isValidFrenchMobile("")).toBe(false); // Empty string
      expect(isValidFrenchMobile(null)).toBe(false); // Null
      expect(isValidFrenchMobile(undefined)).toBe(false); // Undefined
    });
  });

  describe("normalizeFrenchMobile", () => {
    it("should normalize +33 format to 06/07 format", () => {
      expect(normalizeFrenchMobile("+33612345678")).toBe("0612345678");
      expect(normalizeFrenchMobile("+33712345678")).toBe("0712345678");
      expect(normalizeFrenchMobile("+33 6 12 34 56 78")).toBe("0612345678");
      expect(normalizeFrenchMobile("+33 7 12 34 56 78")).toBe("0712345678");
    });

    it("should normalize spaced formats", () => {
      expect(normalizeFrenchMobile("06 12 34 56 78")).toBe("0612345678");
      expect(normalizeFrenchMobile("07 12 34 56 78")).toBe("0712345678");
    });

    it("should normalize dashed formats", () => {
      expect(normalizeFrenchMobile("06-12-34-56-78")).toBe("0612345678");
      expect(normalizeFrenchMobile("07-12-34-56-78")).toBe("0712345678");
      expect(normalizeFrenchMobile("+33-6-12-34-56-78")).toBe("0612345678");
      expect(normalizeFrenchMobile("+33-7-12-34-56-78")).toBe("0712345678");
    });

    it("should handle already normalized numbers", () => {
      expect(normalizeFrenchMobile("0612345678")).toBe("0612345678");
      expect(normalizeFrenchMobile("0712345678")).toBe("0712345678");
    });

    it("should handle edge cases", () => {
      expect(normalizeFrenchMobile("")).toBe("");
      expect(normalizeFrenchMobile(null)).toBe("");
      expect(normalizeFrenchMobile(undefined)).toBe("");
    });
  });

  describe("formatFrenchMobileForDisplay", () => {
    it("should format normalized numbers for display", () => {
      expect(formatFrenchMobileForDisplay("0612345678")).toBe("06 12 34 56 78");
      expect(formatFrenchMobileForDisplay("0712345678")).toBe("07 12 34 56 78");
    });

    it("should handle already formatted numbers", () => {
      expect(formatFrenchMobileForDisplay("06 12 34 56 78")).toBe(
        "06 12 34 56 78"
      );
      expect(formatFrenchMobileForDisplay("07 12 34 56 78")).toBe(
        "07 12 34 56 78"
      );
    });

    it("should handle international format", () => {
      expect(formatFrenchMobileForDisplay("+33612345678")).toBe(
        "06 12 34 56 78"
      );
      expect(formatFrenchMobileForDisplay("+33712345678")).toBe(
        "07 12 34 56 78"
      );
    });

    it("should handle edge cases", () => {
      expect(formatFrenchMobileForDisplay("")).toBe("");
      expect(formatFrenchMobileForDisplay("123")).toBe("123"); // Invalid length
      expect(formatFrenchMobileForDisplay(null)).toBe("");
      expect(formatFrenchMobileForDisplay(undefined)).toBe("");
    });
  });

  describe("getMobileSearchQueries", () => {
    it("should generate all search query variants for 06 numbers", () => {
      const queries = getMobileSearchQueries("0612345678");
      expect(queries).toContain("0612345678");
      expect(queries).toContain("+33612345678");
      expect(queries).toContain("06 12 34 56 78");
      expect(queries).toContain("+33 6 12 34 56 78");
      expect(queries).toContain("06-12-34-56-78");
      expect(queries).toContain("+33-6-12-34-56-78");
    });

    it("should generate all search query variants for 07 numbers", () => {
      const queries = getMobileSearchQueries("0712345678");
      expect(queries).toContain("0712345678");
      expect(queries).toContain("+33712345678");
      expect(queries).toContain("07 12 34 56 78");
      expect(queries).toContain("+33 7 12 34 56 78");
      expect(queries).toContain("07-12-34-56-78");
      expect(queries).toContain("+33-7-12-34-56-78");
    });

    it("should remove duplicates from search queries", () => {
      const queries = getMobileSearchQueries("0612345678");
      const uniqueQueries = [...new Set(queries)];
      expect(queries.length).toBe(uniqueQueries.length);
    });

    it("should handle invalid input", () => {
      expect(getMobileSearchQueries("")).toEqual([""]);
      expect(getMobileSearchQueries("123")).toEqual(["123"]); // Invalid length
      expect(getMobileSearchQueries(null)).toEqual([null]);
      expect(getMobileSearchQueries(undefined)).toEqual([undefined]);
    });
  });
});
