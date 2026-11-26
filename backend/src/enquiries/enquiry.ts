import { z } from 'zod';

/** Strip control characters (incl. CR/LF) so values can never inject mail headers. */
const singleLine = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim())
    .pipe(z.string().min(1).max(max));

export const enquiryInput = z.object({
  productId: z.string().trim().min(1).max(64),
  name: singleLine(100),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[0-9+()\-.\s]*$/, 'Invalid phone number')
    .optional()
    .transform((v) => (v ? v : undefined)),
  message: z.string().trim().min(1).max(2000),
});

export type EnquiryInput = z.infer<typeof enquiryInput>;
