import { createClient } from "@/lib/supabase/server";
import { type EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { type NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next");
  const next = nextParam ?? "/";

  // PKCE flow: Supabase redirects back with ?code= (e.g. resetPasswordForEmail).
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Without an explicit `next` (e.g. Supabase fell back to the Site URL),
      // infer it: a recovery session must land on the update-password screen.
      const isRecovery = decodeAmr(data.session.access_token).includes(
        "recovery",
      );
      redirect(nextParam ?? (isRecovery ? "/auth/update-password" : "/home"));
    } else {
      redirect(`/auth/error?error=${error.message}`);
    }
  }

  if (token_hash && type) {
    const supabase = await createClient();

    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    });
    if (!error) {
      // redirect user to specified redirect URL or root of app
      redirect(next);
    } else {
      // redirect the user to an error page with some instructions
      redirect(`/auth/error?error=${error?.message}`);
    }
  }

  // redirect the user to an error page with some instructions
  redirect(`/auth/error?error=No token hash or type`);
}

// Reads the auth methods (`amr`) from a freshly issued access token. The token
// was just returned by Supabase, so decoding without verifying is safe here.
function decodeAmr(accessToken: string): string[] {
  try {
    const payload = JSON.parse(
      Buffer.from(accessToken.split(".")[1], "base64url").toString(),
    ) as { amr?: Array<{ method: string } | string> };
    return (payload.amr ?? []).map((entry) =>
      typeof entry === "string" ? entry : entry.method,
    );
  } catch {
    return [];
  }
}
