import { SessionRedirect } from "@/components/session-gate";

// A página inicial decide o destino a partir da sessão (no cliente: o mesmo
// código serve a web e o app desktop, que é um export estático).
export default function Home() {
  return <SessionRedirect />;
}
