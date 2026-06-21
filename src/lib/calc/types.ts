/** PROJECT-PLAN.md Section 9.1 */

/** Gas code (e.g. "CO2", "CH4", "N2O", "HFC-134a") -> GWP value for one GWP set. */
export type GwpMap = Record<string, number>;

export type FuelFactor = {
  efCo2: number;
  efCh4: number;
  efN2o: number;
  isRefrigerant: boolean;
  /** GWP lookup key for refrigerants only (Section 9.2's fugitive formula). */
  gasCode?: string | null;
};

export type Scope2Method = "location" | "market";
