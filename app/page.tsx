import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

// This route reads the session (cookies) to redirect; it must not be prerendered.
export const instant = false;

export default async function RootPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  redirect(user ? "/home" : "/auth/login");
}
