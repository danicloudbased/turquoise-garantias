import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getContractorByToken, getFiles, listClaims } from "@/lib/data";
import { PortalView } from "./PortalView";

export const metadata: Metadata = { title: "Portal del contratista" };

export default async function ContratistaPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const contractor = await getContractorByToken(token);
  if (!contractor) notFound();
  const claims = await listClaims({ contractorId: contractor.id, closedDays: 30 });
  const working = claims.filter((c) => ["asignado", "visita_programada", "en_proceso"].includes(c.status));
  const files = await getFiles(working.map((c) => c.id));
  return <PortalView token={token} contractor={contractor} claims={claims} files={files} now={new Date()} />;
}
