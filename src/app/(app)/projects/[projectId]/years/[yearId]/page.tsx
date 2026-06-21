import { notFound } from "next/navigation";

import { db } from "@/lib/db";
import { requireUserId } from "@/lib/dal";
import { resolveFuelFactor, resolveGridFactor, resolveScope3Factor } from "@/lib/calc/resolvers";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FiscalYearHeader } from "@/components/scope-table/fiscal-year-header";
import { GwpSelector } from "@/components/scope-table/gwp-selector";
import { InfoTooltip } from "@/components/scope-table/info-tooltip";
import { ManageFuelFactorsSheet } from "@/components/scope-table/manage-fuel-factors-sheet";
import { ManageGridFactorsSheet } from "@/components/scope-table/manage-grid-factors-sheet";
import { ManageScope3FactorsSheet } from "@/components/scope-table/manage-scope3-factors-sheet";
import { Scope1Table, type FuelOption } from "@/components/scope-table/scope1-table";
import { Scope2MethodSelector } from "@/components/scope-table/scope2-method-selector";
import { Scope2Table } from "@/components/scope-table/scope2-table";
import { Scope3Table, type Scope3ItemOption } from "@/components/scope-table/scope3-table";
import type { Scope1RowDTO } from "@/lib/actions/scope1";
import type { Scope2RowDTO } from "@/lib/actions/scope2";
import type { Scope3RowDTO } from "@/lib/actions/scope3";

export default async function FiscalYearPage({
  params,
}: {
  params: Promise<{ projectId: string; yearId: string }>;
}) {
  const userId = await requireUserId();
  const { projectId, yearId } = await params;

  const fiscalYear = await db.fiscalYear.findFirst({
    where: { id: yearId, projectId, project: { userId } },
    include: { project: true, scopeSettings: true },
  });
  if (!fiscalYear) {
    notFound();
  }

  const scope1Setting = fiscalYear.scopeSettings.find((s) => s.scope === 1);
  const scope2Setting = fiscalYear.scopeSettings.find((s) => s.scope === 2);
  const scope3Setting = fiscalYear.scopeSettings.find((s) => s.scope === 3);
  if (!scope1Setting || !scope2Setting || !scope3Setting) {
    notFound();
  }

  const [
    gwpSets,
    fuels,
    scope1Records,
    fuelOverrides,
    regions,
    scope2Records,
    gridOverrides,
    scope3Items,
    scope3Records,
    scope3Overrides,
  ] = await Promise.all([
    db.gwpSet.findMany({
      where: { OR: [{ isSystem: true }, { userId }] },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    db.fuel.findMany({ orderBy: { name: "asc" } }),
    db.scope1Record.findMany({ where: { fiscalYearId: yearId }, orderBy: { sortOrder: "asc" } }),
    db.fuelEmissionFactorOverride.findMany({ where: { fiscalYearId: yearId } }),
    db.gridFactorDefault.findMany({ orderBy: { name: "asc" } }),
    db.scope2Record.findMany({ where: { fiscalYearId: yearId }, orderBy: { sortOrder: "asc" } }),
    db.gridFactorOverride.findMany({ where: { fiscalYearId: yearId } }),
    db.scope3FactorDefault.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
    db.scope3Record.findMany({ where: { fiscalYearId: yearId }, orderBy: { sortOrder: "asc" } }),
    db.scope3FactorOverride.findMany({ where: { fiscalYearId: yearId } }),
  ]);

  const fuelByKey = new Map(fuels.map((fuel) => [fuel.key, fuel]));
  const overriddenFuelKeys = new Set(fuelOverrides.map((o) => o.fuelKey));

  const scope1Rows: Scope1RowDTO[] = scope1Records.map((record) => {
    const fuel = fuelByKey.get(record.itemKey);
    return {
      id: record.id,
      subcategory: record.subcategory,
      itemKey: record.itemKey,
      itemName: fuel?.name ?? record.itemKey,
      quantity: Number(record.quantity),
      unit: record.unit,
      notes: record.notes,
      co2eKg: Number(record.co2eKg),
      isRefrigerant: fuel?.isRefrigerant ?? false,
    };
  });

  const fuelOptions: FuelOption[] = fuels.map((fuel) => ({
    key: fuel.key,
    name: fuel.name,
    subcategory: fuel.subcategory,
    isRefrigerant: fuel.isRefrigerant,
  }));

  const combustionFuels = fuels.filter((fuel) => !fuel.isRefrigerant);
  const resolvedFuelFactors = await Promise.all(
    combustionFuels.map(async (fuel) => {
      const factor = await resolveFuelFactor(yearId, fuel.key);
      return {
        key: fuel.key,
        name: fuel.name,
        efCo2: factor?.efCo2 ?? 0,
        efCh4: factor?.efCh4 ?? 0,
        efN2o: factor?.efN2o ?? 0,
        isOverridden: overriddenFuelKeys.has(fuel.key),
      };
    }),
  );

  const scope1Kg = scope1Rows.reduce((sum, row) => sum + row.co2eKg, 0);

  // Forces Scope1Table to remount (discarding its local row state in favor of these fresh
  // props) exactly when a GWP-set change or factor override bulk-recomputes co2eKg server-side
  // — both happen "out of band" from the table's own per-row edit flow, so it has no other way
  // to learn about them. Deliberately excludes per-row co2eKg so routine quantity/notes edits
  // (already reflected via the row's own local state) don't trigger a remount and lose the
  // "Saved" indicator.
  const scope1FactorsVersion = `${scope1Setting.gwpSetId}|${[...overriddenFuelKeys].sort().join(",")}`;

  const overriddenRegionKeys = new Set(gridOverrides.map((o) => o.regionKey));

  const scope2Rows: Scope2RowDTO[] = scope2Records.map((record) => ({
    id: record.id,
    energyType: record.energyType,
    method: record.method as "location" | "market",
    regionKey: record.regionKey,
    supplierFactorCo2e: record.supplierFactorCo2e ? Number(record.supplierFactorCo2e) : null,
    quantity: Number(record.quantity),
    unit: record.unit,
    notes: record.notes,
    co2eKg: Number(record.co2eKg),
  }));

  const resolvedGridFactors = await Promise.all(
    regions.map(async (region) => ({
      key: region.key,
      name: region.name,
      efCo2e: (await resolveGridFactor(yearId, region.key)) ?? 0,
      isOverridden: overriddenRegionKeys.has(region.key),
    })),
  );

  const scope2Kg = scope2Rows.reduce((sum, row) => sum + row.co2eKg, 0);

  // Only grid-factor overrides bulk-recompute Scope 2 co2eKg out of band — GWP set changes have
  // no effect (calcScope2Row doesn't take a GwpMap), and a default-method change only affects
  // *new* rows, not existing ones — so this key deliberately only tracks overrides.
  const scope2FactorsVersion = [...overriddenRegionKeys].sort().join(",");

  const scope3ItemByKey = new Map(scope3Items.map((item) => [item.key, item]));
  const overriddenScope3Keys = new Set(scope3Overrides.map((o) => o.itemKey));

  const scope3Rows: Scope3RowDTO[] = scope3Records.map((record) => {
    const item = scope3ItemByKey.get(record.itemKey);
    return {
      id: record.id,
      category: record.category,
      method: record.method,
      itemKey: record.itemKey,
      itemName: item?.name ?? record.itemKey,
      quantity: Number(record.quantity),
      unit: record.unit,
      notes: record.notes,
      co2eKg: Number(record.co2eKg),
    };
  });

  const scope3ItemOptions: Scope3ItemOption[] = scope3Items.map((item) => ({
    key: item.key,
    category: item.category,
    name: item.name,
  }));

  const resolvedScope3Factors = await Promise.all(
    scope3Items.map(async (item) => ({
      key: item.key,
      category: item.category,
      name: item.name,
      unit: item.unit,
      efCo2e: (await resolveScope3Factor(yearId, item.key)) ?? 0,
      isOverridden: overriddenScope3Keys.has(item.key),
    })),
  );

  const scope3Kg = scope3Rows.reduce((sum, row) => sum + row.co2eKg, 0);

  // Same pattern as Scope 2: only factor overrides bulk-recompute out of band.
  const scope3FactorsVersion = [...overriddenScope3Keys].sort().join(",");

  return (
    <div className="flex flex-1 flex-col">
      <FiscalYearHeader
        projectId={projectId}
        companyName={fiscalYear.project.name}
        year={fiscalYear.year}
        scope1Kg={scope1Kg}
        scope2Kg={scope2Kg}
        scope3Kg={scope3Kg}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-4 p-6">
        <Tabs defaultValue="1" className="min-w-0">
          <div className="overflow-x-auto">
            <TabsList>
              <TabsTrigger value="1">Scope 1</TabsTrigger>
              <TabsTrigger value="2">Scope 2</TabsTrigger>
              <TabsTrigger value="3">Scope 3</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="1" className="flex flex-col gap-4 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">GWP set</span>
                <GwpSelector
                  fiscalYearId={yearId}
                  scope={1}
                  currentGwpSetId={scope1Setting.gwpSetId}
                  gwpSets={gwpSets}
                />
              </div>
              <ManageFuelFactorsSheet fiscalYearId={yearId} fuels={resolvedFuelFactors} />
            </div>
            <Scope1Table
              key={scope1FactorsVersion}
              fiscalYearId={yearId}
              initialRows={scope1Rows}
              fuels={fuelOptions}
            />
          </TabsContent>

          <TabsContent value="2" className="flex flex-col gap-4 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm text-muted-foreground">GWP set</span>
                  <InfoTooltip text="This factor is already expressed in CO2e, so the GWP set does not alter this value." />
                  <GwpSelector
                    fiscalYearId={yearId}
                    scope={2}
                    currentGwpSetId={scope2Setting.gwpSetId}
                    gwpSets={gwpSets}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm text-muted-foreground">Default method</span>
                  <Scope2MethodSelector
                    fiscalYearId={yearId}
                    currentMethod={scope2Setting.scope2Method ?? "location"}
                  />
                </div>
              </div>
              <ManageGridFactorsSheet fiscalYearId={yearId} regions={resolvedGridFactors} />
            </div>
            <Scope2Table
              key={scope2FactorsVersion}
              fiscalYearId={yearId}
              initialRows={scope2Rows}
              regions={regions.map((r) => ({ key: r.key, name: r.name }))}
            />
          </TabsContent>

          <TabsContent value="3" className="flex flex-col gap-4 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-sm text-muted-foreground">GWP set</span>
                <InfoTooltip text="This factor is already expressed in CO2e, so the GWP set does not alter this value." />
                <GwpSelector
                  fiscalYearId={yearId}
                  scope={3}
                  currentGwpSetId={scope3Setting.gwpSetId}
                  gwpSets={gwpSets}
                />
              </div>
              <ManageScope3FactorsSheet fiscalYearId={yearId} items={resolvedScope3Factors} />
            </div>
            <Scope3Table
              key={scope3FactorsVersion}
              fiscalYearId={yearId}
              initialRows={scope3Rows}
              items={scope3ItemOptions}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
