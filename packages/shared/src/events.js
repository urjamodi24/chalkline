import { z } from 'zod';

/**
 * Every change to a board is one event in an append-only list.
 * The same event shape is used for drawing, for syncing between users and for replay.
 *
 * - Drawing tools (pen, shapes, text, sticky notes) add a mark to the board.
 * - The eraser adds an event that hides earlier marks, listed in `targets`.
 * - An update moves or restyles earlier marks (colour, width, opacity, layer, text).
 *
 * Nothing is edited in place, so replaying the list in timestamp order
 * rebuilds the board as it was at any moment.
 */

export const DRAW_TOOLS = /** @type {const} */ ([
  'pen',
  'rect',
  'ellipse',
  'line',
  'arrow',
  'diamond',
  'text',
  'sticky',
  'node',
]);
export const SHAPE_TOOLS = /** @type {const} */ (['rect', 'ellipse', 'diamond', 'arrow', 'line']);
export const TOOLS = /** @type {const} */ ([...DRAW_TOOLS, 'eraser', 'update']);

const point = z.union([
  z.tuple([z.number(), z.number()]),
  z.tuple([z.number(), z.number(), z.number()]),
]);

const base = {
  id: z.string().min(1),
  author: z.string().min(1),
  /** When the event started, in milliseconds since the epoch. */
  ts: z.number().int().nonnegative(),
};

export const drawEventSchema = z.object({
  ...base,
  tool: z.enum(DRAW_TOOLS),
  /** Pen: every sampled point as [x, y, pressure]. Shapes: [start, end]. Text: [position]. */
  points: z.array(point).min(1),
  color: z.string().min(1),
  width: z.number().positive(),
  /** How long the stroke took to draw, so replay can animate it. */
  duration: z.number().nonnegative().default(0),
  text: z.string().optional(),
  /** 0 to 1. Missing means fully opaque. */
  opacity: z.number().min(0).max(1).optional(),
  /** Layer order. Higher draws on top; missing means 0. */
  z: z.number().optional(),
  /** Line or arrow: ids of the shapes its ends are attached to. Attached ends follow the shape. */
  from: z.string().optional(),
  to: z.string().optional(),
  /** Mind map node: the node it branches from. Missing means it is the centre of a map. */
  parent: z.string().optional(),
  /** Marks added together (a template) share a group id, so they select and move as one. */
  group: z.string().optional(),
});

export const eraseEventSchema = z.object({
  ...base,
  tool: z.literal('eraser'),
  /** Ids of the draw events this erase hides. */
  targets: z.array(z.string()).min(1),
});

export const updateEventSchema = z.object({
  ...base,
  tool: z.literal('update'),
  /** Ids of the draw events this update changes. */
  targets: z.array(z.string()).min(1),
  /** Only the fields that change. `move` shifts the mark by [dx, dy]. */
  props: z
    .object({
      color: z.string().min(1).optional(),
      width: z.number().positive().optional(),
      opacity: z.number().min(0).max(1).optional(),
      z: z.number().optional(),
      text: z.string().optional(),
      move: z.tuple([z.number(), z.number()]).optional(),
      /** A new group id, or an empty string to take the marks out of their group. */
      group: z.string().optional(),
    })
    .refine((p) => Object.keys(p).length > 0, 'an update must change something'),
});

export const boardEventSchema = z.discriminatedUnion('tool', [
  drawEventSchema,
  eraseEventSchema,
  updateEventSchema,
]);

/** @typedef {z.infer<typeof drawEventSchema>} DrawEvent */
/** @typedef {z.infer<typeof eraseEventSchema>} EraseEvent */
/** @typedef {z.infer<typeof updateEventSchema>} UpdateEvent */
/** @typedef {z.infer<typeof boardEventSchema>} BoardEvent */

/**
 * Checks an event and fills in defaults. Throws if the event is malformed.
 * @param {unknown} value
 * @returns {BoardEvent}
 */
export function parseEvent(value) {
  return boardEventSchema.parse(value);
}

/**
 * True when a value is a well-formed board event. Used to skip bad data
 * from other clients instead of crashing.
 * @param {unknown} value
 */
export function isValidEvent(value) {
  return boardEventSchema.safeParse(value).success;
}

/** A short random id, unique enough for events and rooms. */
export function randomId(length = 10) {
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let out = '';
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return out;
}
