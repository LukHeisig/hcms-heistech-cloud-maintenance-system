import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import RevisionStats from "@/components/revisions/RevisionStats";
import UpcomingRevisions from "@/components/revisions/UpcomingRevisions";
import RevisionTasksList from "@/components/revisions/RevisionTasksList";
import useMyRevisionTasks from "@/hooks/useMyRevisionTasks";

export default function DashboardRevisions({ user, companies }) {
  const navigate = useNavigate();
  const [selected, setSelected] = useState("");
  const companyId = companies.some((c) => c.id === selected) ? selected : companies[0]?.id || "";

  const { data: reports = [], isLoading: loadingReports } = useQuery({
    queryKey: ["revisionReports", companyId],
    queryFn: () => base44.entities.RevisionReport.filter({ company_id: companyId }, "-created_date", 1000),
    enabled: !!companyId,
  });
  const { data: defects = [], isLoading: loadingDefects } = useQuery({
    queryKey: ["revisionDefects", companyId],
    queryFn: () => base44.entities.RevisionDefect.filter({ company_id: companyId }, "-created_date", 5000),
    enabled: !!companyId,
  });
  const tasks = useMyRevisionTasks(user, true).filter((t) => t.company_id === companyId);

  const activeReports = useMemo(() => reports.filter((r) => !r.is_archived), [reports]);
  const activeDefects = useMemo(() => {
    const archived = new Set(reports.filter((r) => r.is_archived).map((r) => r.id));
    return defects.filter((d) => !archived.has(d.report_id));
  }, [reports, defects]);

  if (!companyId) return <p className="text-sm text-muted-foreground py-8">Žádný podnik nemá aktivní modul Revize.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {companies.length > 1 ? (
          <Select value={companyId} onValueChange={setSelected}>
            <SelectTrigger className="w-64 max-w-full bg-card" aria-label="Podnik"><SelectValue /></SelectTrigger>
            <SelectContent>{companies.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
        ) : <span />}
        <Button asChild variant="outline" className="gap-2">
          <Link to={`/Revisions?company=${companyId}`}><ShieldCheck className="w-4 h-4" /> Otevřít revize</Link>
        </Button>
      </div>
      {loadingReports || loadingDefects ? (
        <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin" aria-label="Načítání revizí" /></div>
      ) : <>
        <RevisionStats reports={activeReports} defects={activeDefects} />
        <div className="grid lg:grid-cols-2 gap-6">
          <UpcomingRevisions reports={activeReports} onOpen={() => navigate(`/Revisions?company=${companyId}`)} />
          <RevisionTasksList tasks={tasks} />
        </div>
      </>}
    </div>
  );
}