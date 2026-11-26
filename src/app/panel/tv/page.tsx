import type { Metadata } from "next";
import { TvView } from "@/components/panel/TvView";
import { requireStaff } from "@/lib/auth";
import { PROJECT_NAME } from "@/lib/constants";
import { listClaims } from "@/lib/data";

export const metadata: Metadata = { title: "Modo TV" };

export default async function TvPage() {
  await requireStaff();
  const claims = await listClaims();
  return <TvView claims={claims} project={PROJECT_NAME} now={new Date()} />;
}
