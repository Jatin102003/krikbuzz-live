import { z } from 'zod';

export const chatMessageSchema = z.object({
  text: z
    .string({ required_error: 'Message text is required.' })
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(300, 'Message cannot exceed 300 characters.'),
});

export const askQuestionSchema = z.object({
  question: z
    .string({ required_error: 'Question is required.' })
    .trim()
    .min(2, 'Please ask a slightly longer question.')
    .max(300, 'Question cannot exceed 300 characters.'),
});
