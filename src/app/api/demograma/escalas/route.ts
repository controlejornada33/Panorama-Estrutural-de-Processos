import { saveShift } from "@/lib/panorama/server/shifts";

/** Cadastra uma escala. */
export async function POST(request: Request) {
  return saveShift(request);
}
