/**
 * Secret bersama NextAuth (JWT + middleware edge). Ditaruh di modul
 * terpisah tanpa dependensi apa pun agar aman diimpor dari middleware
 * (edge runtime) maupun route handler (node runtime).
 */
export const AUTH_SECRET =
  process.env.NEXTAUTH_SECRET ?? "memoloop-dev-secret-change-me";
