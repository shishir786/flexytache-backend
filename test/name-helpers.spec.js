import { describe, expect, it } from "@jest/globals";
import { combineNames, splitFullName } from "../src/utility/name-helpers.js";

describe("Name Helpers", () => {
  describe("combineNames", () => {
    it("should combine first name and last name with space", () => {
      expect(combineNames("Jean", "Dupont")).toBe("Jean Dupont");
      expect(combineNames("Marie", "Martin")).toBe("Marie Martin");
      expect(combineNames("Pierre", "Bernard")).toBe("Pierre Bernard");
    });

    it("should handle names with extra spaces", () => {
      expect(combineNames("  Jean  ", "  Dupont  ")).toBe("Jean Dupont");
      expect(combineNames(" Marie ", " Martin ")).toBe("Marie Martin");
    });

    it("should handle single character names", () => {
      expect(combineNames("A", "B")).toBe("A B");
      expect(combineNames("Jean", "D")).toBe("Jean D");
      expect(combineNames("M", "Dupont")).toBe("M Dupont");
    });

    it("should handle compound names", () => {
      expect(combineNames("Jean-Pierre", "Dupont-Martin")).toBe(
        "Jean-Pierre Dupont-Martin"
      );
      expect(combineNames("Marie-Claire", "De La Cruz")).toBe(
        "Marie-Claire De La Cruz"
      );
    });

    it("should handle names with apostrophes", () => {
      expect(combineNames("Jean", "D'Artagnan")).toBe("Jean D'Artagnan");
      expect(combineNames("Marie", "O'Connor")).toBe("Marie O'Connor");
    });

    it("should handle edge cases", () => {
      expect(combineNames("", "")).toBe(" ");
      expect(combineNames("Jean", "")).toBe("Jean ");
      expect(combineNames("", "Dupont")).toBe(" Dupont");
    });

    it("should handle null and undefined inputs", () => {
      expect(combineNames(null, null)).toBe("null null");
      expect(combineNames(undefined, undefined)).toBe("undefined undefined");
      expect(combineNames("Jean", null)).toBe("Jean null");
      expect(combineNames(null, "Dupont")).toBe("null Dupont");
    });
  });

  describe("splitFullName", () => {
    it("should split full name into first and last name", () => {
      expect(splitFullName("Jean Dupont")).toEqual({
        firstName: "Jean",
        lastName: "Dupont",
      });

      expect(splitFullName("Marie Martin")).toEqual({
        firstName: "Marie",
        lastName: "Martin",
      });
    });

    it("should handle multiple names by treating first as firstName and rest as lastName", () => {
      expect(splitFullName("Jean Pierre Dupont")).toEqual({
        firstName: "Jean",
        lastName: "Pierre Dupont",
      });

      expect(splitFullName("Marie Claire De La Cruz")).toEqual({
        firstName: "Marie",
        lastName: "Claire De La Cruz",
      });
    });

    it("should handle single name by putting it in firstName", () => {
      expect(splitFullName("Jean")).toEqual({
        firstName: "Jean",
        lastName: "",
      });

      expect(splitFullName("Cher")).toEqual({
        firstName: "Cher",
        lastName: "",
      });
    });

    it("should handle compound names with hyphens", () => {
      expect(splitFullName("Jean-Pierre Dupont-Martin")).toEqual({
        firstName: "Jean-Pierre",
        lastName: "Dupont-Martin",
      });
    });

    it("should handle names with apostrophes", () => {
      expect(splitFullName("Jean D'Artagnan")).toEqual({
        firstName: "Jean",
        lastName: "D'Artagnan",
      });
    });

    it("should handle extra spaces", () => {
      expect(splitFullName("  Jean   Dupont  ")).toEqual({
        firstName: "Jean",
        lastName: "Dupont",
      });
    });

    it("should handle edge cases", () => {
      expect(splitFullName("")).toEqual({
        firstName: "",
        lastName: "",
      });

      expect(splitFullName("   ")).toEqual({
        firstName: "",
        lastName: "",
      });
    });

    it("should handle null and undefined inputs", () => {
      expect(splitFullName(null)).toEqual({
        firstName: "",
        lastName: "",
      });

      expect(splitFullName(undefined)).toEqual({
        firstName: "",
        lastName: "",
      });
    });
  });

  describe("combineNames and splitFullName integration", () => {
    it("should be reversible for simple names", () => {
      const firstName = "Jean";
      const lastName = "Dupont";
      const fullName = combineNames(firstName, lastName);
      const split = splitFullName(fullName);

      expect(split.firstName).toBe(firstName);
      expect(split.lastName).toBe(lastName);
    });

    it("should handle round-trip for compound names", () => {
      const firstName = "Jean-Pierre";
      const lastName = "Dupont-Martin";
      const fullName = combineNames(firstName, lastName);
      const split = splitFullName(fullName);

      expect(split.firstName).toBe(firstName);
      expect(split.lastName).toBe(lastName);
    });

    it("should handle round-trip for names with apostrophes", () => {
      const firstName = "Jean";
      const lastName = "D'Artagnan";
      const fullName = combineNames(firstName, lastName);
      const split = splitFullName(fullName);

      expect(split.firstName).toBe(firstName);
      expect(split.lastName).toBe(lastName);
    });
  });
});
