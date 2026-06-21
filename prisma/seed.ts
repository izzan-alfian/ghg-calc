import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

import { PrismaClient } from "../src/generated/prisma/client";
import { SYSTEM_GWP_SET_IDS } from "../src/lib/constants/gwp";

const adapter = new PrismaMariaDb(process.env.DATABASE_URL!);
const db = new PrismaClient({ adapter });

/**
 * GWP-100 values per PROJECT-PLAN.md Section 8.2 (GHG Protocol GWP table compiling IPCC
 * AR4/AR5/AR6). AR4 has no separate fossil-methane value, so CH4_fossil reuses the AR4 CH4
 * value per the plan's note ("— (use 25)").
 */
const GWP_SETS = [
  {
    id: SYSTEM_GWP_SET_IDS.AR4,
    source: "AR4",
    name: "IPCC AR4",
    values: {
      CO2: 1,
      CH4: 25,
      CH4_fossil: 25,
      N2O: 298,
      SF6: 22800,
      NF3: 17200,
      "HFC-23": 14800,
      "HFC-32": 675,
      "HFC-125": 3500,
      "HFC-134a": 1430,
    },
  },
  {
    id: SYSTEM_GWP_SET_IDS.AR5,
    source: "AR5",
    name: "IPCC AR5",
    values: {
      CO2: 1,
      CH4: 28,
      CH4_fossil: 30,
      N2O: 265,
      SF6: 23500,
      NF3: 16100,
      "HFC-23": 12400,
      "HFC-32": 677,
      "HFC-125": 3170,
      "HFC-134a": 1300,
    },
  },
  {
    id: SYSTEM_GWP_SET_IDS.AR6,
    source: "AR6",
    name: "IPCC AR6",
    values: {
      CO2: 1,
      CH4: 27.0,
      CH4_fossil: 29.8,
      N2O: 273,
      SF6: 24300,
      NF3: 17400,
      "HFC-23": 14600,
      "HFC-32": 771,
      "HFC-125": 3740,
      "HFC-134a": 1530,
    },
  },
] as const;

async function seedGwpSets() {
  for (const set of GWP_SETS) {
    await db.gwpSet.upsert({
      where: { id: set.id },
      update: { name: set.name, source: set.source, isSystem: true, userId: null },
      create: { id: set.id, name: set.name, source: set.source, isSystem: true, userId: null },
    });

    for (const [gasCode, gwpValue] of Object.entries(set.values)) {
      await db.gwpValue.upsert({
        where: { gwpSetId_gasCode: { gwpSetId: set.id, gasCode } },
        update: { gwpValue },
        create: { gwpSetId: set.id, gasCode, gwpValue },
      });
    }
  }
  console.log(`Seeded ${GWP_SETS.length} system GWP sets.`);
}

/** Gas catalog per PROJECT-PLAN.md Section 8.1. */
const GASES = [
  { code: "CO2", name: "Carbon dioxide" },
  { code: "CH4", name: "Methane (non-fossil)" },
  { code: "CH4_fossil", name: "Methane (fossil)" },
  { code: "N2O", name: "Nitrous oxide" },
  { code: "SF6", name: "Sulfur hexafluoride" },
  { code: "NF3", name: "Nitrogen trifluoride" },
  { code: "HFC-23", name: "HFC-23" },
  { code: "HFC-32", name: "HFC-32" },
  { code: "HFC-125", name: "HFC-125" },
  { code: "HFC-134a", name: "HFC-134a" },
] as const;

async function seedGases() {
  for (const gas of GASES) {
    await db.gas.upsert({
      where: { code: gas.code },
      update: { name: gas.name },
      create: gas,
    });
  }
  console.log(`Seeded ${GASES.length} gases.`);
}

/**
 * Scope 1 fuel combustion factors per PROJECT-PLAN.md Section 8.3. All marked `[VERIFY]` in the
 * plan — indicative magnitudes, not yet replaced with authoritative IPCC 2006 / DEFRA figures
 * (tracked in Section 17's pre-production checklist).
 *
 * `diesel` is listed as "mobile/stationary" in the plan (used as both a vehicle and a
 * stationary generator fuel). The schema only allows one catalog subcategory per fuel, so it's
 * stored here as "stationary" (diesel generators are a very common stationary source for this
 * app's audience); `gasoline` already covers the typical vehicle-fuel case as "mobile".
 */
const FUELS = [
  {
    key: "diesel",
    name: "Diesel / Gas oil",
    subcategory: "stationary",
    defaultUnit: "liter",
    isRefrigerant: false,
    factor: { efCo2: 2.68, efCh4: 0.0001, efN2o: 0.00002 },
  },
  {
    key: "gasoline",
    name: "Gasoline / Petrol",
    subcategory: "mobile",
    defaultUnit: "liter",
    isRefrigerant: false,
    factor: { efCo2: 2.31, efCh4: 0.0003, efN2o: 0.00005 },
  },
  {
    key: "lpg",
    name: "LPG",
    subcategory: "stationary",
    defaultUnit: "kg",
    isRefrigerant: false,
    factor: { efCo2: 2.98, efCh4: 0.00005, efN2o: 0.000005 },
  },
  {
    key: "natural_gas",
    name: "Natural gas",
    subcategory: "stationary",
    defaultUnit: "m3",
    isRefrigerant: false,
    factor: { efCo2: 2.02, efCh4: 0.00004, efN2o: 0.000004 },
  },
  {
    key: "kerosene",
    name: "Kerosene",
    subcategory: "stationary",
    defaultUnit: "liter",
    isRefrigerant: false,
    factor: { efCo2: 2.5, efCh4: 0.0001, efN2o: 0.00002 },
  },
  {
    key: "fuel_oil",
    name: "Fuel oil (residual)",
    subcategory: "stationary",
    defaultUnit: "liter",
    isRefrigerant: false,
    factor: { efCo2: 3.15, efCh4: 0.0001, efN2o: 0.00002 },
  },
  {
    key: "coal",
    name: "Coal (sub-bituminous)",
    subcategory: "stationary",
    defaultUnit: "kg",
    isRefrigerant: false,
    factor: { efCo2: 2.4, efCh4: 0.0003, efN2o: 0.00004 },
  },
  // Refrigerants (fugitive): the leaked gas itself is the emission, so EF columns are 0 — the
  // calc engine looks up the gas's GWP by `key` instead (Section 8.3 / 9.2).
  {
    key: "hfc_134a",
    name: "HFC-134a",
    subcategory: "fugitive",
    defaultUnit: "kg",
    isRefrigerant: true,
    gasCode: "HFC-134a",
    factor: { efCo2: 0, efCh4: 0, efN2o: 0 },
  },
  {
    key: "hfc_32",
    name: "HFC-32",
    subcategory: "fugitive",
    defaultUnit: "kg",
    isRefrigerant: true,
    gasCode: "HFC-32",
    factor: { efCo2: 0, efCh4: 0, efN2o: 0 },
  },
  {
    key: "sf6",
    name: "SF6",
    subcategory: "fugitive",
    defaultUnit: "kg",
    isRefrigerant: true,
    gasCode: "SF6",
    factor: { efCo2: 0, efCh4: 0, efN2o: 0 },
  },
] as const;

async function seedFuels() {
  for (const fuel of FUELS) {
    const gasCode = "gasCode" in fuel ? fuel.gasCode : null;
    await db.fuel.upsert({
      where: { key: fuel.key },
      update: {
        name: fuel.name,
        subcategory: fuel.subcategory,
        defaultUnit: fuel.defaultUnit,
        isRefrigerant: fuel.isRefrigerant,
        gasCode,
      },
      create: {
        key: fuel.key,
        name: fuel.name,
        subcategory: fuel.subcategory,
        defaultUnit: fuel.defaultUnit,
        isRefrigerant: fuel.isRefrigerant,
        gasCode,
      },
    });

    await db.fuelEmissionFactorDefault.upsert({
      where: { fuelKey: fuel.key },
      update: { ...fuel.factor, source: "PROJECT-PLAN.md Section 8.3 [VERIFY]" },
      create: {
        fuelKey: fuel.key,
        ...fuel.factor,
        source: "PROJECT-PLAN.md Section 8.3 [VERIFY]",
      },
    });
  }
  console.log(`Seeded ${FUELS.length} fuels with default emission factors.`);
}

/** Scope 2 grid factors (Indonesia) per PROJECT-PLAN.md Section 8.4. Marked `[VERIFY]`. */
const GRID_FACTORS = [
  { key: "jamali", name: "Jawa-Madura-Bali", efCo2e: 0.85 },
  { key: "sumatera", name: "Sumatera", efCo2e: 0.75 },
  { key: "kalimantan", name: "Kalimantan", efCo2e: 0.9 },
  { key: "sulawesi", name: "Sulawesi", efCo2e: 0.8 },
  { key: "other", name: "Other / National average", efCo2e: 0.85 },
] as const;

async function seedGridFactors() {
  for (const grid of GRID_FACTORS) {
    await db.gridFactorDefault.upsert({
      where: { key: grid.key },
      update: {
        name: grid.name,
        efCo2e: grid.efCo2e,
        source: "PROJECT-PLAN.md Section 8.4 [VERIFY]",
      },
      create: {
        key: grid.key,
        name: grid.name,
        efCo2e: grid.efCo2e,
        source: "PROJECT-PLAN.md Section 8.4 [VERIFY]",
      },
    });
  }
  console.log(`Seeded ${GRID_FACTORS.length} grid factors.`);
}

/**
 * Scope 3 factors per PROJECT-PLAN.md Section 8.5. The plan gives explicit examples for
 * categories 1, 4, 5, 6, 7, 11, 12 and explicitly tasks the implementer with adding at least
 * one example per remaining category (2, 3, 8, 9, 10, 13, 14, 15) "so the dropdowns are never
 * empty." Those additions follow the same indicative-EEIO/activity style as the plan's own
 * examples and are marked `[VERIFY]` identically — none of this is production data.
 */
const SCOPE3_FACTORS = [
  { key: "cat1_purchased_goods_spend", category: 1, method: "spend", name: "Purchased goods and services (spend-based)", unit: "USD", efCo2e: 0.45 },
  { key: "cat2_capital_goods_spend", category: 2, method: "spend", name: "Capital goods (spend-based)", unit: "USD", efCo2e: 0.4 },
  { key: "cat3_fuel_energy_upstream", category: 3, method: "activity", name: "Upstream T&D losses (electricity)", unit: "kWh", efCo2e: 0.05 },
  { key: "cat4_road_freight", category: 4, method: "activity", name: "Road freight", unit: "tonne.km", efCo2e: 0.1 },
  { key: "cat5_waste_landfill", category: 5, method: "activity", name: "Waste to landfill", unit: "kg", efCo2e: 0.45 },
  { key: "cat6_air_travel_short", category: 6, method: "distance", name: "Air travel (short-haul)", unit: "passenger.km", efCo2e: 0.15 },
  { key: "cat6_air_travel_long", category: 6, method: "distance", name: "Air travel (long-haul)", unit: "passenger.km", efCo2e: 0.2 },
  { key: "cat7_commute_car", category: 7, method: "distance", name: "Employee commute (car)", unit: "km", efCo2e: 0.17 },
  { key: "cat8_upstream_leased_assets", category: 8, method: "activity", name: "Upstream leased assets (electricity use)", unit: "kWh", efCo2e: 0.85 },
  { key: "cat9_downstream_transport", category: 9, method: "activity", name: "Downstream transportation and distribution", unit: "tonne.km", efCo2e: 0.12 },
  { key: "cat10_processing_sold_products", category: 10, method: "activity", name: "Processing of sold products", unit: "kWh", efCo2e: 0.5 },
  { key: "cat11_use_of_product_electric", category: 11, method: "activity", name: "Use of sold products (electricity-using)", unit: "kWh", efCo2e: 0.85 },
  { key: "cat12_eol_landfill", category: 12, method: "activity", name: "End-of-life treatment (landfill)", unit: "kg", efCo2e: 0.45 },
  { key: "cat13_downstream_leased_assets", category: 13, method: "activity", name: "Downstream leased assets (electricity use)", unit: "kWh", efCo2e: 0.85 },
  { key: "cat14_franchises_spend", category: 14, method: "spend", name: "Franchises (spend-based)", unit: "USD", efCo2e: 0.4 },
  { key: "cat15_investments_spend", category: 15, method: "spend", name: "Investments (financed emissions, spend-based)", unit: "USD", efCo2e: 0.3 },
] as const;

async function seedScope3Factors() {
  for (const factor of SCOPE3_FACTORS) {
    await db.scope3FactorDefault.upsert({
      where: { key: factor.key },
      update: {
        category: factor.category,
        method: factor.method,
        name: factor.name,
        unit: factor.unit,
        efCo2e: factor.efCo2e,
        source: "PROJECT-PLAN.md Section 8.5 [VERIFY]",
      },
      create: {
        key: factor.key,
        category: factor.category,
        method: factor.method,
        name: factor.name,
        unit: factor.unit,
        efCo2e: factor.efCo2e,
        source: "PROJECT-PLAN.md Section 8.5 [VERIFY]",
      },
    });
  }
  console.log(`Seeded ${SCOPE3_FACTORS.length} Scope 3 factors covering all 15 categories.`);
}

async function main() {
  await seedGwpSets();
  await seedGases();
  await seedFuels();
  await seedGridFactors();
  await seedScope3Factors();
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
