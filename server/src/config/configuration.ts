export function configuration() {
  return {
    port: Number(process.env.PORT ?? 3001),
    clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:3000',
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
