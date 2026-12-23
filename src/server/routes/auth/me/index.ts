import { route } from "@/lib/api";
import { currentAccount } from "@/lib/auth/session";

/** Who is signed in, if anyone. Used by the interface after a sign-in. */
export async function GET() {
  return route(async () => {
    const account = await currentAccount();
    return { account };
  });
}
