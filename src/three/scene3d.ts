// The entry of the lazily loaded `scene3d` chunk (spec §7.6). Only ExplorerShell and UnitShell import it,
// dynamically, so both 3D views share one chunk and three.js is downloaded once.
export { default } from "./Explorer3D";
export { default as UnitView3D } from "./UnitView3D";
