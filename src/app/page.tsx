import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

// A página inicial decide o destino a partir da sessão; por isso é dinâmica.
export const instant = false;

export default async function Home() {
  const session = await getSession();

  if (!session?.user) {
    redirect("/sign-in");
  }

  redirect(session.user.role === "admin" ? "/admin" : "/user/dashboard");
}
