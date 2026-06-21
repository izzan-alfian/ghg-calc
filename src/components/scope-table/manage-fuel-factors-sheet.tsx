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
import { FuelFactorRow, type ResolvedFuelFactor } from "@/components/scope-table/fuel-factor-row";

export function ManageFuelFactorsSheet({
  fiscalYearId,
  fuels,
}: {
  fiscalYearId: string;
  fuels: ResolvedFuelFactor[];
}) {
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="outline" size="sm" />}>
        Manage factors for this year
      </SheetTrigger>
      <SheetContent className="sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Scope 1 fuel factors</SheetTitle>
          <SheetDescription>
            Resolved CO2/CH4/N2O factors per unit for this fiscal year. Editing a fuel here
            overrides the system default for this year only — other fiscal years are unaffected.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-3 overflow-y-auto px-4 pb-4">
          {fuels.map((fuel) => (
            <FuelFactorRow
              key={`${fuel.key}-${fuel.efCo2}-${fuel.efCh4}-${fuel.efN2o}`}
              fiscalYearId={fiscalYearId}
              fuel={fuel}
            />
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
