import { db } from "@/lib/db";
import type { GwpMap } from "@/lib/calc/types";

export async function getGwpMap(gwpSetId: string): Promise<GwpMap> {
  const values = await db.gwpValue.findMany({ where: { gwpSetId } });
  const map: GwpMap = {};
  for (const value of values) {
    map[value.gasCode] = Number(value.gwpValue);
  }
  return map;
}
