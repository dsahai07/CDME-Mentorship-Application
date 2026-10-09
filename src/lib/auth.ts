import NextAuth from "next-auth";
import Entra from "next-auth/providers/microsoft-entra-id";
import Credentials from "next-auth/providers/credentials";
import { cache } from "react";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { findUser, resolveIdentity, updateIdentity } from "@/modules/users";
import { syncUserOnLogin } from "@/modules/directory";
export const devAuthEnabled = () =>
  process.env.NODE_ENV !== "production" &&
  process.env.AUTH_DEV_LOGIN === "true";
export const entraConfigured = () =>
  !!(
    process.env.AUTH_MICROSOFT_ENTRA_ID_ID &&
    process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET &&
    process.env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID
  );
export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET,
  pages: { signIn: "/sign-in", error: "/sign-in" },
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  providers: [
    ...(entraConfigured()
      ? [
          Entra({
            clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID,
            clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
            issuer: `https://login.microsoftonline.com/${process.env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID}/v2.0`,
            authorization: {
              params: {
                scope: "openid profile email offline_access User.Read",
              },
            },
          }),
        ]
      : []),
    ...(devAuthEnabled()
      ? [
          Credentials({
            id: "dev",
            name: "Development profile",
            credentials: { userId: {} },
            async authorize(credentials) {
              if (!devAuthEnabled() || typeof credentials.userId !== "string")
                return null;
              const user = await findUser(credentials.userId);
              if (!user?.isActive) return null;
              await updateIdentity(user.id, { lastLoginAt: new Date() });
              return { id: user.id, name: user.name, email: user.email };
            },
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === "dev") return devAuthEnabled();
      if (account?.provider !== "microsoft-entra-id" || !profile) return false;
      try {
        const matched = await resolveIdentity({
          oid: profile.oid,
          email: profile.email || profile.preferred_username,
          name: profile.name,
        });
        user.id = matched.id;
        const accessToken = account.access_token;
        after(async () => {
          await syncUserOnLogin(matched, accessToken);
        });
        return true;
      } catch {
        return false;
      }
    },
    async jwt({ token, user }) {
      if (user) token.sub = user.id;
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
export const getCurrentUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await findUser(session.user.id);
  return user?.isActive ? user : null;
});
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  return user;
}
