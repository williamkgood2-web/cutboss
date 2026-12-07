export type Precision = 4 | 8 | 16 | 32;

/** Input unit and display unit. Digits you type are in this unit. */
export type UnitDisplay =
  | "in-frac"
  | "ft-in-frac"
  | "decimal-in"
  | "decimal-ft"
  | "mm";

export type ThemeMode = "dark" | "light";

export type SticksSequence = "by-room" | "min-stock" | "min-handling";

export type SheetsSequence = "by-sheet" | "by-rip-width" | "crosscut-first";

export type Grade = "paint" | "stain";

/** Sheet part grain relative to the factory sheet. */
export type GrainDir = "with-sheet" | "across" | "dont-care";

/** Which factory dimension the sheet's grain runs with. */
export type SheetGrainAlong = "length" | "width";

export interface Settings {
  precision: Precision;
  unitDisplay: UnitDisplay;
  theme: ThemeMode;
  /** Keypad / unit tap vibration. Default ON; missing key → ON. */
  haptics: boolean;
  sticksSequence: SticksSequence;
  sheetsSequence: SheetsSequence;
  /** Keep a stick leftover at or above this length (in ticks). Default 16". */
  leftoverKeepStickTicks: number;
  /** Keep a sheet leftover if both sides are at or above this. Default 6". */
  leftoverKeepSheetTicks: number;
  /**
   * Lifetime unlock, kept on this device. Payment is not connected yet:
   * the Unlock button sets this flag and no charge is made.
   */
  pro: boolean;
  /** First free Sticks sequence (≤10 parts) has been used. */
  sticksFreeUsed: boolean;
  /** First free Sheets sequence (≤10 parts) has been used. */
  sheetsFreeUsed: boolean;
}

export interface StickStock {
  lengthTicks: number;
  qty: number;
}

export interface SheetStock {
  widthTicks: number;
  lengthTicks: number;
  qty: number;
}

export interface StickPart {
  id: string;
  label: string;
  qty: number;
  lengthTicks: number;
  group: string;
  pairKey: string;
  done: boolean;
}

export interface SheetPart {
  id: string;
  label: string;
  qty: number;
  widthTicks: number;
  lengthTicks: number;
  grain: GrainDir;
  group: string;
  pairKey: string;
  done: boolean;
}

export interface SequencedCut {
  id: string;
  partId: string;
  label: string;
  lengthTicks: number;
  group: string;
  pairKey: string;
  /** Running position from the left end of the stick (includes left end-trim). */
  fromLeftTicks: number;
  done: boolean;
}

export interface SequencedStick {
  id: string;
  /** 1-based, for "rooms mixed on stick N". */
  index: number;
  source: "stock" | "offcut";
  offcutId?: string;
  stockLengthTicks: number;
  stockLabel: string;
  /**
   * A factory stick: true = already on the truck, false = one to buy.
   * Missing on offcuts, and on plans saved before 2026-12-07.
   */
  fromTruck?: boolean;
  cuts: SequencedCut[];
  leftoverTicks: number;
  leftoverKeep: boolean;
  leftoverTag: string;
  mixedRooms: boolean;
}

export interface StickUnplaced {
  partId: string;
  label: string;
  lengthTicks: number;
  message: string;
}

export interface StickBuyLine {
  lengthTicks: number;
  qty: number;
}

export interface StickSequenceResult {
  ok: boolean;
  reason?: string;
  mode: SticksSequence;
  sticks: SequencedStick[];
  unplaced: StickUnplaced[];
  buy: StickBuyLine[];
  yieldPct: number;
  leftoverTicks: number;
  usedOffcutIds: string[];
  /** True after the user taps Save N offcuts. Missing on old runs = already saved. */
  leftoversSaved?: boolean;
}

export interface SequencedSheetCut {
  id: string;
  partId: string;
  label: string;
  alongTicks: number;
  fromEndTicks: number;
  group: string;
  pairKey: string;
  done: boolean;
}

export interface SequencedSheetLeftover {
  widthTicks: number;
  lengthTicks: number;
  keep: boolean;
  tag: string;
}

export interface SequencedStrip {
  id: string;
  index: number;
  widthTicks: number;
  alongTicks: number;
  offFactoryEdge: boolean;
  ripDone: boolean;
  cuts: SequencedSheetCut[];
  leftover: SequencedSheetLeftover | null;
}

export interface SequencedSheet {
  id: string;
  index: number;
  source: "stock" | "offcut";
  offcutId?: string;
  widthTicks: number;
  lengthTicks: number;
  stockLabel: string;
  /**
   * A factory sheet: true = already on the truck, false = one to buy.
   * Missing on offcuts, and on plans saved before 2026-12-07.
   */
  fromTruck?: boolean;
  ripAlong: "length" | "width";
  ripNote?: string;
  strips: SequencedStrip[];
  leftoverBand: SequencedSheetLeftover | null;
}

export interface SheetUnplaced {
  partId: string;
  label: string;
  widthTicks: number;
  lengthTicks: number;
  message: string;
}

export interface SheetBuyLine {
  widthTicks: number;
  lengthTicks: number;
  qty: number;
}

export interface SheetSequenceResult {
  ok: boolean;
  reason?: string;
  mode: SheetsSequence;
  sheets: SequencedSheet[];
  unplaced: SheetUnplaced[];
  buy: SheetBuyLine[];
  yieldPct: number;
  usedOffcutIds: string[];
  altSheetCount?: number;
  altMode?: SheetsSequence;
  leftoversSaved?: boolean;
}

export interface StickMaterial {
  id: string;
  name: string;
  grade: Grade;
  kerfTicks: number;
  endTrimTicks: number;
  stockLengths: StickStock[];
  parts: StickPart[];
  /** Vault leftovers pulled into the next sequence. Not consumed until confirm. */
  selectedOffcutIds: string[];
  lastSequence: StickSequenceResult | null;
}

export interface SheetMaterial {
  id: string;
  name: string;
  thicknessLabel: string;
  grade: Grade;
  kerfTicks: number;
  edgeTrimTicks: number;
  partOversizeTicks: number;
  grainDefault: GrainDir;
  /**
   * Factory grain axis. Will: Vertical ↔ length (96″ long edge);
   * Horizontal ↔ width (48″ short edge).
   */
  grainAlong: SheetGrainAlong;
  /** Default false: trim only the first factory edge you rip from. */
  trimAllEdges: boolean;
  stockSheets: SheetStock[];
  parts: SheetPart[];
  selectedOffcutIds: string[];
  lastSequence: SheetSequenceResult | null;
}

export interface Offcut {
  id: string;
  type: "stick" | "sheet";
  materialName: string;
  lengthTicks?: number;
  widthTicks?: number;
  grain?: GrainDir;
  sourceJobId: string;
  sourceJobName: string;
  date: number;
  keep: boolean;
  note: string;
}

export interface Job {
  id: string;
  name: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
  stickMaterials: StickMaterial[];
  sheetMaterials: SheetMaterial[];
  activeStickMaterialId: string;
  activeSheetMaterialId: string;
  offcuts: Offcut[];
}
