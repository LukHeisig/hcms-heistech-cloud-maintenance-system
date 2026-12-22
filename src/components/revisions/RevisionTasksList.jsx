import React from "react";
import { Link } from "react-router-dom";
import { ClipboardCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fmtDate, isDefectOverdue } from "./revisionConstants";

export default function RevisionTasksList({ tasks }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-violet-600" /> Moje úkoly v závadách
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {tasks.length === 0 && <p className="text-sm text-muted-foreground">Žádné úkoly nečekají na vyřízení.</p>}
        {tasks.map((d) => (
          <Link key={`${d.task}-${d.id}`} to={`/Revisions?company=${d.company_id}&defect=${d.id}`}
            className="block p-3 rounded-lg border hover:bg-slate-50">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <p className="font-semibold text-sm text-foreground">{d.defect_number || "Závada"}</p>
              <Badge variant="outline" className={d.task === "take" ? "bg-amber-100 text-amber-800" : "bg-violet-100 text-violet-800"}>
                {d.task === "take" ? "K převzetí" : "K ověření"}
              </Badge>
              {isDefectOverdue(d) && <Badge variant="destructive" className="text-xs">Po termínu</Badge>}
            </div>
            <p className="text-xs text-muted-foreground line-clamp-2">{d.description}</p>
            {d.due_date && <p className="text-xs text-muted-foreground mt-1">Termín: {fmtDate(d.due_date)}</p>}
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}