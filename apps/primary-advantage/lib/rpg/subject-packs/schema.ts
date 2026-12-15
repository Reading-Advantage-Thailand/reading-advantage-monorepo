import { z } from "zod";
import { PLACES } from "../places";
import { BAND_SHAPES } from "./step-bands";
import { TONE_COLORS } from "./tones";

/** The ids of the subject packs. The preview flag names one of them. */
export const PACK_ID_VALUES = ["math", "zhongwen"] as const;

/** The id of a subject pack. */
export type PackId = (typeof PACK_ID_VALUES)[number];

/** A lower-case hex colour. */
const hexColor = z.string().regex(/^#[0-9a-f]{6}$/);

/** A kebab-case name: a scene or an item id. */
const kebabName = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

/** A full `[TH: ...]` slot. No agent writes real Thai wording (spec FR-7). */
const thaiSlot = z.string().regex(/^\[TH: [^\]]+\]$/);

/** One tone of a pack: the tone number and its colour from the tone table. */
const toneEntrySchema = z
  .object({
    tone: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal("neutral")]),
    color: hexColor,
  })
  .strict()
  .refine((entry) => TONE_COLORS[entry.tone] === entry.color, {
    message: "The tone colour must be the colour of that tone in the tone table",
  });

/** One step-family band: its shape, its two colours and the base steps that it covers. */
export const bandSchema = z
  .object({
    key: kebabName,
    name: z.string().min(1),
    shape: z.enum(BAND_SHAPES),
    fill: hexColor,
    text: hexColor,
    steps: z.array(z.number().int().min(1).max(14)).min(1),
  })
  .strict();

/** The contract of one subject pack (spec "The pack contract"). Both packs fill it. */
export const packSchema = z
  .object({
    id: z.enum(PACK_ID_VALUES),
    title: z.string().min(1),
    places: z.record(z.enum(PLACES), kebabName),
    items: z.record(kebabName, z.string().regex(/^\/rpg\/subjects\/[a-z]+\/items\/[a-z0-9-]+\.png$/)),
    bands: z.array(bandSchema),
    progress: z
      .object({
        kind: z.enum(["bridge", "painted-signs"]),
        total: z.number().int().positive(),
      })
      .strict(),
    tones: z.array(toneEntrySchema),
    workSurface: z.string().min(1).nullable(),
    labels: z.record(z.string().min(1), thaiSlot),
  })
  .strict();

/** One step-family band of a pack. */
export type Band = z.infer<typeof bandSchema>;

/** A subject pack. */
export type Pack = z.infer<typeof packSchema>;
