import { PanelNav } from "@/components/panel/PanelNav";
import { requireStaff } from "@/lib/auth";
import { PROJECT_NAME } from "@/lib/constants";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  return (
    <div className="panel-bg min-h-dvh text-white">
      <PanelNav project={PROJECT_NAME} user={user.email} />
      {children}
    </div>
  );
}
