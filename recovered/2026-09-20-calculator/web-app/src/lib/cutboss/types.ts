export type Precision = 4 | 8 | 16 | 32;

/** Input unit and display unit. Digits you type are in this unit. */
export type UnitDisplay =
  | "in-frac"
  | "ft-in-frac"
  | "decimal-in"
  | "decimal-ft"
  | "mm";

export type ThemeMode = "dark" | "light";

export interface Settings {
  precision: Precision;
  unitDisplay: UnitDisplay;
  theme: ThemeMode;
  /** Keypad / unit tap vibration. Default ON; missing key → ON. */
  haptics: boolean;
}
