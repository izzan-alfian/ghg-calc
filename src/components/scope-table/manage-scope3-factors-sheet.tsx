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
import {
  Scope3FactorRow,
  type ResolvedScope3Factor,
} from "@/components/scope-table/scope3-factor-row";

export function ManageScope3FactorsSheet({
  fiscalYearId,
  items,
}: {
  fiscalYearId: string;
  items: ResolvedScope3Factor[];
}) {
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="outline" size="sm" />}>
        Manage factors for this year
      </SheetTrigger>
      <SheetContent className="sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Scope 3 factors</SheetTitle>
          <SheetDescription>
            Resolved CO2e factors for this fiscal year, across all 15 categories. Editing an
            item here overrides the system default for this year only.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-3 overflow-y-auto px-4 pb-4">
          {items.map((item) => (
            <Scope3FactorRow
              key={`${item.key}-${item.efCo2e}`}
              fiscalYearId={fiscalYearId}
              item={item}
            />
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
