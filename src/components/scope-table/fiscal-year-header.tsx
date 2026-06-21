import { DownloadIcon } from "lucide-react";

import { kgToTonnes } from "@/lib/calc/co2e";
import { Button } from "@/components/ui/button";

function Kpi({ label, kg }: { label: string; kg: number }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-card px-3 py-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-lg font-semibold tabular-nums text-foreground">
        {kgToTonnes(kg).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}{" "}
        <span className="text-xs font-normal text-muted-foreground">t CO2e</span>
      </span>
    </div>
  );
}

export function FiscalYearHeader({
  projectId,
  companyName,
  year,
  scope1Kg,
  scope2Kg,
  scope3Kg,
}: {
  projectId: string;
  companyName: string;
  year: number;
  scope1Kg: number;
  scope2Kg: number;
  scope3Kg: number;
}) {
  const totalKg = scope1Kg + scope2Kg + scope3Kg;

  return (
    <div className="flex flex-col gap-3 border-b border-border p-6">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-foreground">{companyName}</h1>
          <p className="text-sm text-muted-foreground">Fiscal year {year}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          render={<a href={`/api/export/${projectId}`} download />}
          nativeButton={false}
        >
          <DownloadIcon data-icon="inline-start" />
          Export CSV
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Kpi label="Scope 1" kg={scope1Kg} />
        <Kpi label="Scope 2" kg={scope2Kg} />
        <Kpi label="Scope 3" kg={scope3Kg} />
        <Kpi label="Total" kg={totalKg} />
      </div>
      <p className="text-xs text-muted-foreground">
        This tool aids emissions estimation. It is not certified reporting.
      </p>
    </div>
  );
}
