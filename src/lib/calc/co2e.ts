/** All stored emissions are in kg CO2e (PROJECT-PLAN.md golden rule #2). Display in tonnes. */
export function kgToTonnes(kg: number): number {
  return kg / 1000;
}
