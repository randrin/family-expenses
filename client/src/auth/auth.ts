import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { signInSchema } from "@/schemas/auth.schema";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

declare module "next-auth" {
  interface Session {
    accessToken?: string;
    familyId?: string | null;
    role?: "owner" | "member" | null;
    platformRole?: "user" | "super-admin";
    user: DefaultSession["user"] & { id: string };
  }

  interface User {
    accessToken?: string;
    familyId?: string | null;
    role?: "owner" | "member" | null;
    platformRole?: "user" | "super-admin";
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      credentials: {
        email: {},
        password: {},
      },
      async authorize(credentials) {
        const parsed = signInSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const response = await fetch(`${apiUrl}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        });
        if (!response.ok) return null;

        const body = (await response.json()) as {
          accessToken: string;
          user: {
            id: string;
            email: string;
            displayName: string;
            familyId: string | null;
            role: "owner" | "member" | null;
            platformRole: "user" | "super-admin";
          };
        };

        return {
          id: body.user.id,
          email: body.user.email,
          name: body.user.displayName,
          accessToken: body.accessToken,
          familyId: body.user.familyId,
          role: body.user.role,
          platformRole: body.user.platformRole === "super-admin" ? "super-admin" : "user",
        };
      },
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/auth/signin" },
  callbacks: {
    jwt({ token, user, trigger, session }) {
      if (user?.accessToken) token.accessToken = user.accessToken;
      if (user) {
        token.familyId = user.familyId ?? null;
        token.role = user.role ?? null;
        token.platformRole = user.platformRole === "super-admin" ? "super-admin" : "user";
      }
      if (trigger === "update" && session) {
        const next = session as {
          accessToken?: string;
          familyId?: string | null;
          role?: "owner" | "member" | null;
          platformRole?: "user" | "super-admin";
        };
        if (typeof next.accessToken === "string") token.accessToken = next.accessToken;
        token.familyId = next.familyId ?? null;
        token.role = next.role ?? null;
        if (next.platformRole === "super-admin" || next.platformRole === "user") {
          token.platformRole = next.platformRole;
        }
      }
      return token;
    },
    session({ session, token }) {
      session.accessToken = typeof token.accessToken === "string" ? token.accessToken : undefined;
      session.familyId = typeof token.familyId === "string" ? token.familyId : null;
      session.role = token.role === "owner" || token.role === "member" ? token.role : null;
      session.platformRole = token.platformRole === "super-admin" ? "super-admin" : "user";
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
