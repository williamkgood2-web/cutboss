/**
 * Cabinet run and filler math. Pure functions, lengths in ticks (64ths of an inch).
 *
 * A run is a wall-to-wall opening filled with boxes (cabinets and appliance openings).
 * Whatever is left over is made up with fillers. A filler against a wall is ripped wide
 * and scribed, because walls are rarely plumb.
 */

export interface RunBox {
  id: string;
  label: string;
  widthTicks: number;
  qty: number;
}

export interface RunInput {
  wallTicks: number;
  boxes: RunBox[];
  /** How many fillers share the leftover. */
  fillers: number;
}

export type RunStatus =
  /** No wall width yet. */
  | "empty"
  /** The boxes are wider than the wall. */
  | "over"
  /** The boxes fit. */
  | "ok";

export interface RunResult {
  status: RunStatus;
  boxCount: number;
  boxesTicks: number;
  /** Wall minus boxes. Negative when the boxes do not fit. */
  remainderTicks: number;
  /** Width of each filler, widest first. They always add up to the remainder exactly. */
  fillerTicks: number[];
  /** True when every filler is the same width. */
  even: boolean;
}

/**
 * Split the leftover across the fillers on the working fraction (`stepTicks`, for example
 * 4 ticks when working in sixteenths). When it does not divide evenly, some fillers get one
 * step more, so every width is a size you can set a saw to and they still add up exactly.
 */
export function splitFillers(remainderTicks: number, fillers: number, stepTicks: number): number[] {
  const n = Math.max(0, Math.floor(fillers));
  if (n === 0 || remainderTicks <= 0) return [];
  const step = Math.max(1, Math.round(stepTicks));
  const base = Math.floor(remainderTicks / n / step) * step;
  let extra = remainderTicks - base * n;
  const out: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const bump = extra >= step ? step : 0;
    out.push(base + bump);
    extra -= bump;
  }
  // Anything finer than one step (the leftover itself was off the working fraction)
  // goes on the first filler so the total is still exact.
  out[0] = out[0]! + extra;
  return out.sort((a, b) => b - a);
}

export function planRun(input: RunInput, stepTicks: number): RunResult {
  const boxes = input.boxes.filter((b) => b.widthTicks > 0 && b.qty > 0);
  const boxCount = boxes.reduce((sum, b) => sum + b.qty, 0);
  const boxesTicks = boxes.reduce((sum, b) => sum + b.widthTicks * b.qty, 0);
  const remainderTicks = input.wallTicks - boxesTicks;
  if (input.wallTicks <= 0) {
    return { status: "empty", boxCount, boxesTicks, remainderTicks: 0, fillerTicks: [], even: true };
  }
  if (remainderTicks < 0) {
    return { status: "over", boxCount, boxesTicks, remainderTicks, fillerTicks: [], even: true };
  }
  const fillerTicks = splitFillers(remainderTicks, input.fillers, stepTicks);
  return {
    status: "ok",
    boxCount,
    boxesTicks,
    remainderTicks,
    fillerTicks,
    even: fillerTicks.every((w) => w === fillerTicks[0]),
  };
}

export type ScribePoint = "top" | "middle" | "bottom";

export interface ScribeInput {
  /** Gap between the box and the wall at each height. 0 means not measured. */
  topTicks: number;
  middleTicks: number;
  bottomTicks: number;
  /** Extra width left on for scribing. */
  allowanceTicks: number;
}

export interface ScribeReading {
  point: ScribePoint;
  /** The gap measured there: the finished filler width at that height. */
  gapTicks: number;
  /** How much comes off the ripped filler at that height. */
  takeOffTicks: number;
}

export interface ScribeResult {
  /** False until at least one gap is entered. */
  ready: boolean;
  /** Rip the filler to this: the widest gap plus the allowance. */
  ripTicks: number;
  widestTicks: number;
  narrowestTicks: number;
  /** How far the wall runs out between the readings. */
  taperTicks: number;
  widestAt: ScribePoint | null;
  readings: ScribeReading[];
}

export function scribeFiller(input: ScribeInput): ScribeResult {
  const all: { point: ScribePoint; gapTicks: number }[] = [
    { point: "top", gapTicks: input.topTicks },
    { point: "middle", gapTicks: input.middleTicks },
    { point: "bottom", gapTicks: input.bottomTicks },
  ];
  const measured = all.filter((r) => r.gapTicks > 0);
  if (measured.length === 0) {
    return {
      ready: false,
      ripTicks: 0,
      widestTicks: 0,
      narrowestTicks: 0,
      taperTicks: 0,
      widestAt: null,
      readings: [],
    };
  }
  const widest = measured.reduce((a, b) => (b.gapTicks > a.gapTicks ? b : a));
  const narrowestTicks = Math.min(...measured.map((r) => r.gapTicks));
  const ripTicks = widest.gapTicks + Math.max(0, input.allowanceTicks);
  return {
    ready: true,
    ripTicks,
    widestTicks: widest.gapTicks,
    narrowestTicks,
    taperTicks: widest.gapTicks - narrowestTicks,
    widestAt: widest.point,
    readings: measured.map((r) => ({ ...r, takeOffTicks: ripTicks - r.gapTicks })),
  };
}
