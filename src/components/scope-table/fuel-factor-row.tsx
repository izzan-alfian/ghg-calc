"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { setFuelFactorOverrideAction, resetFuelFactorOverrideAction } from "@/lib/actions/scope1";

export type ResolvedFuelFactor = {
  key: string;
  name: string;
  efCo2: number;
  efCh4: number;
  efN2o: number;
  isOverridden: boolean;
};

export function FuelFactorRow({
  fiscalYearId,
  fuel,
}: {
  fiscalYearId: string;
  fuel: ResolvedFuelFactor;
}) {
  const [state, action, pending] = useActionState(setFuelFactorOverrideAction, undefined);
  const formId = `fuel-factor-${fuel.key}`;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{fuel.name}</span>
        {fuel.isOverridden && <Badge variant="secondary">Overridden</Badge>}
      </div>

      <form action={action} id={formId}>
        <input type="hidden" name="fiscalYearId" value={fiscalYearId} />
        <input type="hidden" name="fuelKey" value={fuel.key} />
        <FieldGroup className="grid grid-cols-3 gap-2">
          <Field>
            <FieldLabel htmlFor={`${formId}-co2`}>EF CO2</FieldLabel>
            <Input
              id={`${formId}-co2`}
              name="efCo2"
              type="number"
              step="any"
              min={0}
              defaultValue={fuel.efCo2}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${formId}-ch4`}>EF CH4</FieldLabel>
            <Input
              id={`${formId}-ch4`}
              name="efCh4"
              type="number"
              step="any"
              min={0}
              defaultValue={fuel.efCh4}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${formId}-n2o`}>EF N2O</FieldLabel>
            <Input
              id={`${formId}-n2o`}
              name="efN2o"
              type="number"
              step="any"
              min={0}
              defaultValue={fuel.efN2o}
            />
          </Field>
        </FieldGroup>
        {state?.error && <FieldError>{state.error}</FieldError>}
      </form>

      <div className="flex justify-end gap-2">
        {fuel.isOverridden && (
          <form action={resetFuelFactorOverrideAction}>
            <input type="hidden" name="fiscalYearId" value={fiscalYearId} />
            <input type="hidden" name="fuelKey" value={fuel.key} />
            <Button type="submit" variant="outline" size="sm">
              Reset to default
            </Button>
          </form>
        )}
        <Button type="submit" form={formId} size="sm" disabled={pending}>
          {pending ? "Saving..." : "Save"}
        </Button>
      </div>
    </div>
  );
}
