import Papa from "papaparse";

import { db } from "@/lib/db";
import { resolveFactor } from "@/lib/calc/resolve-factor";

/** PROJECT-PLAN.md Section 12 — exact column order. */
const COLUMNS = [
  "project_name",
  "company_name",
  "fiscal_year",
  "scope",
  "category_or_subcategory",
  "item",
  "method",
  "quantity",
  "unit",
  "emission_factor_used",
  "gwp_set",
  "co2e_kg",
  "co2e_tonnes",
  "created_at",
] as const;

type ExportRow = Record<(typeof COLUMNS)[number], string | number>;

export async function buildProjectExportRows(projectId: string): Promise<ExportRow[]> {
  const project = await db.project.findUniqueOrThrow({
    where: { id: projectId },
    include: {
      fiscalYears: {
        include: {
          scopeSettings: { include: { gwpSet: true } },
          scope1: true,
          scope2: true,
          scope3: true,
        },
      },
    },
  });

  // Global catalogs, fetched once for the whole export rather than per row.
  const [fuels, fuelDefaults, gridDefaults, scope3Defaults] = await Promise.all([
    db.fuel.findMany(),
    db.fuelEmissionFactorDefault.findMany(),
    db.gridFactorDefault.findMany(),
    db.scope3FactorDefault.findMany(),
  ]);
  const fuelByKey = new Map(fuels.map((f) => [f.key, f]));
  const fuelDefaultByKey = new Map(fuelDefaults.map((f) => [f.fuelKey, f]));
  const gridDefaultByKey = new Map(gridDefaults.map((g) => [g.key, g]));
  const scope3DefaultByKey = new Map(scope3Defaults.map((s) => [s.key, s]));

  const rows: ExportRow[] = [];

  for (const fiscalYear of project.fiscalYears) {
    const scope1Setting = fiscalYear.scopeSettings.find((s) => s.scope === 1);
    const scope2Setting = fiscalYear.scopeSettings.find((s) => s.scope === 2);
    const scope3Setting = fiscalYear.scopeSettings.find((s) => s.scope === 3);

    const [fuelOverrides, gridOverrides, scope3Overrides] = await Promise.all([
      db.fuelEmissionFactorOverride.findMany({ where: { fiscalYearId: fiscalYear.id } }),
      db.gridFactorOverride.findMany({ where: { fiscalYearId: fiscalYear.id } }),
      db.scope3FactorOverride.findMany({ where: { fiscalYearId: fiscalYear.id } }),
    ]);
    const fuelOverrideByKey = new Map(fuelOverrides.map((o) => [o.fuelKey, o]));
    const gridOverrideByKey = new Map(gridOverrides.map((o) => [o.regionKey, o]));
    const scope3OverrideByKey = new Map(scope3Overrides.map((o) => [o.itemKey, o]));

    const gwpValues =
      scope1Setting &&
      (await db.gwpValue.findMany({ where: { gwpSetId: scope1Setting.gwpSetId } }));
    const gwpByCode = new Map((gwpValues ?? []).map((v) => [v.gasCode, Number(v.gwpValue)]));

    for (const record of fiscalYear.scope1) {
      const fuel = fuelByKey.get(record.itemKey);
      const override = fuelOverrideByKey.get(record.itemKey);
      const systemDefault = fuelDefaultByKey.get(record.itemKey);
      const ef = resolveFactor(
        override && {
          efCo2: Number(override.efCo2),
          efCh4: Number(override.efCh4),
          efN2o: Number(override.efN2o),
        },
        systemDefault && {
          efCo2: Number(systemDefault.efCo2),
          efCh4: Number(systemDefault.efCh4),
          efN2o: Number(systemDefault.efN2o),
        },
      );

      const factorUsed = fuel?.isRefrigerant
        ? `GWP=${gwpByCode.get(fuel.gasCode ?? "") ?? 0}`
        : `CO2=${ef?.efCo2 ?? 0};CH4=${ef?.efCh4 ?? 0};N2O=${ef?.efN2o ?? 0}`;

      rows.push(
        toRow(project, fiscalYear, {
          scope: 1,
          categoryOrSubcategory: record.subcategory,
          item: record.itemKey,
          method: "",
          quantity: Number(record.quantity),
          unit: record.unit,
          emissionFactorUsed: factorUsed,
          gwpSet: scope1Setting?.gwpSet.name ?? "",
          co2eKg: Number(record.co2eKg),
          createdAt: record.createdAt,
        }),
      );
    }

    for (const record of fiscalYear.scope2) {
      let factorUsed = 0;
      if (record.method === "market") {
        factorUsed = record.supplierFactorCo2e ? Number(record.supplierFactorCo2e) : 0;
      } else if (record.regionKey) {
        const override = gridOverrideByKey.get(record.regionKey);
        const systemDefault = gridDefaultByKey.get(record.regionKey);
        factorUsed =
          resolveFactor(
            override && Number(override.efCo2e),
            systemDefault && Number(systemDefault.efCo2e),
          ) ?? 0;
      }

      rows.push(
        toRow(project, fiscalYear, {
          scope: 2,
          categoryOrSubcategory: record.energyType,
          item: record.regionKey ?? "",
          method: record.method,
          quantity: Number(record.quantity),
          unit: record.unit,
          emissionFactorUsed: factorUsed,
          gwpSet: scope2Setting?.gwpSet.name ?? "",
          co2eKg: Number(record.co2eKg),
          createdAt: record.createdAt,
        }),
      );
    }

    for (const record of fiscalYear.scope3) {
      const override = scope3OverrideByKey.get(record.itemKey);
      const systemDefault = scope3DefaultByKey.get(record.itemKey);
      const factorUsed =
        resolveFactor(
          override && Number(override.efCo2e),
          systemDefault && Number(systemDefault.efCo2e),
        ) ?? 0;

      rows.push(
        toRow(project, fiscalYear, {
          scope: 3,
          categoryOrSubcategory: String(record.category),
          item: record.itemKey,
          method: record.method,
          quantity: Number(record.quantity),
          unit: record.unit,
          emissionFactorUsed: factorUsed,
          gwpSet: scope3Setting?.gwpSet.name ?? "",
          co2eKg: Number(record.co2eKg),
          createdAt: record.createdAt,
        }),
      );
    }
  }

  return rows;
}

function toRow(
  project: { name: string; companyName: string },
  fiscalYear: { year: number },
  data: {
    scope: 1 | 2 | 3;
    categoryOrSubcategory: string;
    item: string;
    method: string;
    quantity: number;
    unit: string;
    emissionFactorUsed: string | number;
    gwpSet: string;
    co2eKg: number;
    createdAt: Date;
  },
): ExportRow {
  return {
    project_name: project.name,
    company_name: project.companyName,
    fiscal_year: fiscalYear.year,
    scope: data.scope,
    category_or_subcategory: data.categoryOrSubcategory,
    item: data.item,
    method: data.method,
    quantity: data.quantity,
    unit: data.unit,
    emission_factor_used: data.emissionFactorUsed,
    gwp_set: data.gwpSet,
    co2e_kg: data.co2eKg,
    co2e_tonnes: data.co2eKg / 1000,
    created_at: data.createdAt.toISOString(),
  };
}

export function rowsToCsv(rows: ExportRow[]): string {
  return Papa.unparse({
    fields: [...COLUMNS],
    data: rows.map((row) => COLUMNS.map((column) => row[column])),
  });
}
