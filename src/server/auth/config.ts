import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { prismaDb } from 'prisma/prismaDb';
import { verifyPassword } from './secrets';
import { credentialsSchema } from './validation';

export const { handlers, auth, signIn, signOut } = NextAuth({
  pages: { signIn: '/login', error: '/login' },
  session: { strategy: 'jwt', maxAge: 8 * 60 * 60 },
  providers: [
    Credentials({
      credentials: { email: { type: 'email' }, password: { type: 'password' } },
      async authorize(input) {
        const result = credentialsSchema.safeParse(input);
        if (!result.success) return null;

        const { email, password } = result.data;
        const user = await prismaDb.user.findUnique({
          where: { email },
          select: { id: true, email: true, fullName: true, passwordHash: true },
        });
        const validPassword = await verifyPassword(password, user?.passwordHash ?? undefined);
        if (!user || !validPassword) return null;

        return { id: user.id, email: user.email, name: user.fullName };
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
