import { z } from 'zod';

const EnvSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(3333),
    HOST: z.string().min(1).default('0.0.0.0'),
    CORS_ORIGINS: z.string().default('http://localhost:3000'),
    SUPABASE_URL: z.string().url().optional().or(z.literal('')),
    SUPABASE_ANON_KEY: z.string().optional().or(z.literal('')),
    SUPABASE_SERVICE_ROLE_KEY: z.string().optional().or(z.literal('')),
    RESEND_API_KEY: z.string().optional().or(z.literal('')),
    EMAIL_FROM: z.string().optional().or(z.literal('')),
  })
  .superRefine((val, ctx) => {
    if (val.NODE_ENV === 'production') {
      if (!val.SUPABASE_URL) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['SUPABASE_URL'],
          message: 'SUPABASE_URL é obrigatória em produção.',
        });
      }
      if (!val.SUPABASE_SERVICE_ROLE_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['SUPABASE_SERVICE_ROLE_KEY'],
          message: 'SUPABASE_SERVICE_ROLE_KEY é obrigatória em produção.',
        });
      }
    }
  });

export type AppEnv = Omit<z.infer<typeof EnvSchema>, 'CORS_ORIGINS'> & {
  CORS_ORIGINS: string[];
};

export function loadEnv(raw: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = EnvSchema.parse(raw);
  const origins = parsed.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    ...parsed,
    SUPABASE_URL: parsed.SUPABASE_URL || undefined,
    SUPABASE_ANON_KEY: parsed.SUPABASE_ANON_KEY || undefined,
    SUPABASE_SERVICE_ROLE_KEY: parsed.SUPABASE_SERVICE_ROLE_KEY || undefined,
    RESEND_API_KEY: parsed.RESEND_API_KEY || undefined,
    EMAIL_FROM: parsed.EMAIL_FROM || 'Manutix <no-reply@manutix.local>',
    CORS_ORIGINS: origins,
  };
}
