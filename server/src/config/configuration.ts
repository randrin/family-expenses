export function clientOrigins(value = process.env.CLIENT_ORIGIN): string[] {
  const origins = (value ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter((origin) => origin.length > 0);
  return origins.length > 0 ? origins : ['http://localhost:3000'];
}

export function configuration() {
  const origins = clientOrigins();
  return {
    port: Number(process.env.PORT ?? 3001),
    clientOrigin: origins[0],
    clientOrigins: origins,
    databaseUrl: process.env.DATABASE_URL,
    jwtSecret: process.env.JWT_SECRET,
    jwtExpiresInSeconds: Number(process.env.JWT_EXPIRES_IN_SECONDS ?? 60 * 60 * 24 * 7),
    superAdminEmails: (process.env.SUPER_ADMIN_EMAILS ?? '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter((email) => email.length > 0),
    resend: {
      apiKey: process.env.RESEND_API_KEY,
      fromEmail: process.env.RESEND_FROM_EMAIL ?? 'onboarding@resend.dev',
    },
  };
}
