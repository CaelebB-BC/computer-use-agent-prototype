export type Action =
  | { type: "click"; x: number; y: number; boundingBox?: BoundingBox }
  | { type: "type"; text: string }
  | { type: "keypress"; key: string }
  | { type: "scroll"; deltaY: number }
  | { type: "wait"; ms: number }
  | { type: "done"; reasoning: string; success: boolean };

/**
 * Bounding box coordinates normalized to [0, 1000]
 * Format: [ymin, xmin, ymax, xmax]
 */
export interface BoundingBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}
