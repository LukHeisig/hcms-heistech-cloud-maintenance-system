import React, { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Droplet, Activity, Loader2, Map, ShieldCheck } from "lucide-react";
import DashboardRevisions from "@/components/dashboard/DashboardRevisions";
import DashboardLayout from "@/components/dashboard/layout/DashboardLayout";
import DashboardDemip from "@/components/dashboard/DashboardDemip";
import DashboardVibration from "@/components/dashboard/DashboardVibration";
import "@/components/dashboard/moduleDashboard.css";

export default function ModuleDashboard({ demipEnabled, vibrationEnabled, revisionsEnabled, loading, description, demip, vibration, revisions }) {
  const [params, setParams] = useSearchParams();
  const requested = params.get("module");
  const anyEnabled = demipEnabled || vibrationEnabled || revisionsEnabled;
  const tab = ["vibration", "layout"].includes(requested) && vibrationEnabled ? requested
    : requested === "revisions" && revisionsEnabled ? "revisions"
    : demipEnabled ? "demip" : vibrationEnabled ? "vibration" : "revisions";
  const tabs = [["demip", "DEMIP", Droplet, demipEnabled], ["vibration", "Vibrace", Activity, vibrationEnabled], ["layout", "Layout", Map, vibrationEnabled], ["revisions", "Revize", ShieldCheck, revisionsEnabled]].filter(item => item[3]);
  useEffect(() => {
    if (!loading && anyEnabled && requested !== tab) {
      setParams(prev => { const next = new URLSearchParams(prev); next.set("module", tab); return next; }, { replace: true });
    }
  }, [loading, anyEnabled, requested, tab, setParams]);
  const choose = value => setParams(prev => { const next = new URLSearchParams(prev); next.set("module", value); return next; });
  return (
    <div className="module-dashboard p-4 md:p-8 min-h-screen bg-dashboard-background text-foreground">
      <div className="max-w-7xl mx-auto min-w-0">
        <header className="mb-6">
          <h1 className="text-3xl md:text-4xl font-bold mb-2">Dashboard</h1>
          <p className="text-muted-foreground">{description}</p>
        </header>
        {loading ? <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin" aria-label="Načítání dashboardu" /></div> : <>
          <div role="tablist" aria-label="Moduly dashboardu" className={`${tabs.length > 1 ? "flex" : "hidden"} border-b border-border mb-6 gap-2 overflow-x-auto`}>
            {tabs.map(([value, label, Icon]) => (
              <button key={value} id={`dashboard-tab-${value}`} role="tab" aria-selected={tab === value} aria-controls={`dashboard-panel-${value}`} onClick={() => choose(value)}
                className={`flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 flex-1 sm:flex-none ${tab === value ? "border-dashboard-accent text-dashboard-accent" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
                <Icon className="w-4 h-4" />{label}
              </button>
            ))}
          </div>
          {!anyEnabled ? <p className="text-sm text-muted-foreground py-8">Pro tento podnik nejsou aktivní moduly DEMIP, Vibrace ani Revize.</p> :
            <section role="tabpanel" id={`dashboard-panel-${tab}`} aria-labelledby={`dashboard-tab-${tab}`}>
              {tab === "revisions" ? <DashboardRevisions {...revisions} /> : tab === "demip" ? <DashboardDemip {...demip} /> : tab === "layout" ? <DashboardLayout {...vibration} /> : <DashboardVibration {...vibration} />}
            </section>}
        </>}
      </div>
    </div>
  );
}