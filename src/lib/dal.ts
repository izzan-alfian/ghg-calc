import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";

/** Throws/redirects to /login if there is no session. Use at the top of every Server Action and protected data fetch. */
export async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  return session.user.id;
}
