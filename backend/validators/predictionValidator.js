import { z } from 'zod';

export const predictionSchema = z.object({
  innings: z.coerce
    .number({ invalid_type_error: 'Innings must be a number.' })
    .int('Innings must be an integer.')
    .refine((v) => v === 1 || v === 2, 'Innings must be 1 or 2.'),
  over: z.coerce
    .number({ invalid_type_error: 'Over must be a number.' })
    .int('Over must be an integer.')
    .min(1, 'Over must be at least 1.')
    .max(50, 'Over number is out of range.'),
  bucket: z.enum(['0-5', '6-10', '11+'], {
    errorMap: () => ({ message: 'Bucket must be one of: 0-5, 6-10, 11+.' }),
  }),
});
