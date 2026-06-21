import { db } from "@/lib/db";
import { requireUserId } from "@/lib/dal";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GwpSetCard } from "@/components/settings/gwp-set-card";
import { GwpSetFormDialog } from "@/components/settings/gwp-set-form-dialog";
import { DefaultFactorsTab } from "@/components/settings/default-factors-tab";
import { GAS_DISPLAY_ORDER } from "@/lib/constants/gwp";

export default async function SettingsPage() {
  const userId = await requireUserId();

  const [gases, gwpSets, fuels, gridFactors, scope3Factors] = await Promise.all([
    db.gas.findMany(),
    db.gwpSet.findMany({
      where: { OR: [{ isSystem: true }, { userId }] },
      include: { values: true },
      orderBy: { name: "asc" },
    }),
    db.fuel.findMany({ orderBy: { name: "asc" } }),
    db.gridFactorDefault.findMany({ orderBy: { name: "asc" } }),
    db.scope3FactorDefault.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
  ]);

  const orderedGases = GAS_DISPLAY_ORDER.map((code) => ({
    code,
    name: gases.find((g) => g.code === code)?.name ?? code,
  })).filter((gas) => gases.some((g) => g.code === gas.code));

  const gwpSetSummaries = gwpSets.map((set) => ({
    id: set.id,
    name: set.name,
    isSystem: set.isSystem,
    values: Object.fromEntries(set.values.map((v) => [v.gasCode, Number(v.gwpValue)])),
  }));

  // Default-EF data for the read-only "Default Emission Factors" tab (Section 11.2). Resolved
  // here without a fiscal year context, so this is always the pure system default, never an
  // override — there's no per-fiscal-year override to apply at this scope.
  const defaultFuels = await Promise.all(
    fuels.map(async (fuel) => {
      const factor = fuel.isRefrigerant
        ? null
        : await db.fuelEmissionFactorDefault.findUnique({ where: { fuelKey: fuel.key } });
      return {
        key: fuel.key,
        name: fuel.name,
        isRefrigerant: fuel.isRefrigerant,
        efCo2: factor ? Number(factor.efCo2) : 0,
        efCh4: factor ? Number(factor.efCh4) : 0,
        efN2o: factor ? Number(factor.efN2o) : 0,
      };
    }),
  );

  const defaultGridFactors = gridFactors.map((region) => ({
    key: region.key,
    name: region.name,
    efCo2e: Number(region.efCo2e),
  }));

  const defaultScope3Factors = scope3Factors.map((item) => ({
    key: item.key,
    category: item.category,
    method: item.method,
    name: item.name,
    unit: item.unit,
    efCo2e: Number(item.efCo2e),
  }));

  return (
    <div className="flex flex-1 flex-col gap-4 p-6">
      <h1 className="text-xl font-semibold text-foreground">Settings</h1>

      <Tabs defaultValue="gwp-sets">
        <TabsList>
          <TabsTrigger value="gwp-sets">GWP Sets</TabsTrigger>
          <TabsTrigger value="defaults">Default Emission Factors</TabsTrigger>
        </TabsList>

        <TabsContent value="gwp-sets" className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              System sets are read-only. Create a custom set to use your own GWP-100 values.
            </p>
            <GwpSetFormDialog
              triggerLabel="+ Create custom set"
              gases={orderedGases}
              baseSets={gwpSetSummaries}
            />
          </div>
          <div className="flex flex-col gap-3">
            {gwpSetSummaries.map((set) => (
              <GwpSetCard key={set.id} set={set} isSystem={set.isSystem} gases={orderedGases} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="defaults">
          <DefaultFactorsTab
            fuels={defaultFuels}
            gridFactors={defaultGridFactors}
            scope3Factors={defaultScope3Factors}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
