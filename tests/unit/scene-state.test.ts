import { describe, expect, it } from "vitest";
import { OVERVIEW, parseScene, sceneReducer, writeScene } from "@/core/scene-state";

const sp = (s: string) => new URLSearchParams(s);

describe("sceneReducer", () => {
  it("goes down the levels and back", () => {
    let s = sceneReducer(OVERVIEW, { type: "block", block: "B" });
    expect(s).toEqual({ block: "B", floor: null, apartment: null });
    s = sceneReducer(s, { type: "floor", floor: 4 });
    expect(s).toEqual({ block: "B", floor: 4, apartment: null });
    s = sceneReducer(s, { type: "apartment", id: "B-4-03" });
    expect(s).toEqual({ block: "B", floor: 4, apartment: "B-4-03" });
    s = sceneReducer(s, { type: "back" });
    s = sceneReducer(s, { type: "back" });
    expect(s).toEqual({ block: "B", floor: null, apartment: null });
    expect(sceneReducer(s, { type: "back" })).toEqual(OVERVIEW);
  });

  it("jumps straight to an apartment from the overview", () => {
    expect(sceneReducer(OVERVIEW, { type: "apartment", id: "B-4-03" })).toEqual({ block: "B", floor: 4, apartment: "B-4-03" });
  });

  it("ignores impossible steps", () => {
    expect(sceneReducer(OVERVIEW, { type: "floor", floor: 2 })).toEqual(OVERVIEW);
    const a = sceneReducer(OVERVIEW, { type: "block", block: "A" });
    expect(sceneReducer(a, { type: "floor", floor: 8 })).toEqual(a);
    expect(sceneReducer(a, { type: "apartment", id: "X-1-01" })).toEqual(a);
    expect(sceneReducer(a, { type: "reset" })).toEqual(OVERVIEW);
  });
});

describe("scene URL", () => {
  it("drops invalid values", () => {
    expect(parseScene(sp("bloc=Z&etaj=99&ap=X-1-01"))).toEqual(OVERVIEW);
    expect(parseScene(sp("bloc=A&etaj=8"))).toEqual({ block: "A", floor: null, apartment: null });
    expect(parseScene(sp("bloc=B&etaj=p"))).toEqual({ block: "B", floor: 0, apartment: null });
  });

  it("lets the apartment win over a mismatched block", () => {
    expect(parseScene(sp("ap=B-4-03&bloc=A"))).toEqual({ block: "B", floor: 4, apartment: "B-4-03" });
  });

  it("round-trips and keeps other parameters", () => {
    for (const s of [OVERVIEW, { block: "C" as const, floor: 0, apartment: null }, { block: "B" as const, floor: 4, apartment: "B-4-03" }]) {
      const out = writeScene(sp("camere=2&bloc=A"), s);
      expect(out.get("camere")).toBe("2");
      expect(parseScene(out)).toEqual(s);
    }
    expect(writeScene(sp(""), { block: "C", floor: 0, apartment: null }).toString()).toBe("bloc=C&etaj=p");
  });
});
