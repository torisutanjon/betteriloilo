import { z } from 'zod';

export const Correction = z.strictObject({
  date: z.iso.date(),
  dataset: z.string().trim().min(1),
  was: z.string().trim().min(1),
  now: z.string().trim().min(1),
  reason: z.string().trim().min(1),
  issue: z.string().regex(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+$/),
  release: z.string().regex(/^\d{4}-\d{2}-\d{2}\.\d+$/),
});

// Append-only, newest first. Only published corrections with a real issue.
export const corrections: z.infer<typeof Correction>[] = [];
