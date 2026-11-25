import { describe, expect, it } from "vitest";
import { countLabel, floorLabel, formatArea, formatPrice, parseFloorSlug, roomsLabel, statusLabel } from "@/core/format";

const sp = (t: string) => t.replace(/ /g, "\u00a0");

describe("format", () => {
  it("formats prices and areas the Romanian way", () => {
    expect(formatPrice(128500)).toBe(sp("128.500 €"));
    expect(formatPrice(1250000)).toBe(sp("1.250.000 €"));
    expect(formatPrice(500)).toBe(sp("500 €"));
    expect(formatArea(54.2)).toBe(sp("54,20 m²"));
    expect(formatArea(126.5)).toBe(sp("126,50 m²"));
  });

  it("names floors, rooms and statuses", () => {
    expect(floorLabel(0)).toBe("P");
    expect(floorLabel(4)).toBe("4");
    expect(parseFloorSlug("p")).toBe(0);
    expect(parseFloorSlug("4")).toBe(4);
    expect(parseFloorSlug("04")).toBeNull();
    expect(parseFloorSlug("x")).toBeNull();
    expect(roomsLabel(1)).toBe("Garsonieră");
    expect(roomsLabel(4)).toBe("Penthouse 4 camere");
    expect(statusLabel("vandut")).toBe("Vândut");
  });

  it("uses „de” from 20 up", () => {
    expect(countLabel(1, "apartament", "apartamente")).toBe("1 apartament");
    expect(countLabel(3, "apartament", "apartamente")).toBe("3 apartamente");
    expect(countLabel(19, "apartament", "apartamente")).toBe("19 apartamente");
    expect(countLabel(24, "apartament", "apartamente")).toBe("24 de apartamente");
    expect(countLabel(102, "apartament", "apartamente")).toBe("102 apartamente");
    expect(countLabel(0, "apartament", "apartamente")).toBe("0 apartamente");
  });
});
