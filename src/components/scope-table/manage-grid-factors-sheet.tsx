"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { GridFactorRow, type ResolvedGridFactor } from "@/components/scope-table/grid-factor-row";

export function ManageGridFactorsSheet({
  fiscalYearId,
  regions,
}: {
  fiscalYearId: string;
  regions: ResolvedGridFactor[];
}) {
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="outline" size="sm" />}>
        Manage factors for this year
      </SheetTrigger>
      <SheetContent className="sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Scope 2 grid factors</SheetTitle>
          <SheetDescription>
            Resolved location-based grid factors (kg CO2e/kWh) for this fiscal year. Editing a
            region here overrides the system default for this year only.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-3 overflow-y-auto px-4 pb-4">
          {regions.map((region) => (
            <GridFactorRow
              key={`${region.key}-${region.efCo2e}`}
              fiscalYearId={fiscalYearId}
              region={region}
            />
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
