import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import supabase from './supabase';

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const { data: user, error } = await supabase
          .from('users')
          .select('id, name, email, password_hash, role, is_active, branch_code')
          .eq('email', credentials.email.toLowerCase())
          .eq('is_deleted', 0)
          .single();

        if (error || !user) return null;
        if (!user.is_active || user.is_active === 0) return null;

        const isValid = await bcrypt.compare(credentials.password, user.password_hash);
        if (!isValid) return null;

        // Admin portal: only ADMIN accounts may sign in.
        if (user.role !== 'ADMIN') throw new Error('ADMIN_ONLY');

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          branch_code: user.branch_code,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = (user as any).role;
        token.id = user.id;
        token.branch_code = (user as any).branch_code;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).role = token.role;
        (session.user as any).id = token.id;
        (session.user as any).branch_code = token.branch_code;
      }
      return session;
    },
  },
  pages: { signIn: '/login' },
  session: { strategy: 'jwt' },
  secret: process.env.NEXTAUTH_SECRET,
};
