import { InfoIcon } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SCOPE3_CATEGORY_LABELS, SCOPE3_METHOD_LABELS } from "@/lib/constants/scope3";

export type DefaultFuelFactor = {
  key: string;
  name: string;
  isRefrigerant: boolean;
  efCo2: number;
  efCh4: number;
  efN2o: number;
};

export type DefaultGridFactor = {
  key: string;
  name: string;
  efCo2e: number;
};

export type DefaultScope3Factor = {
  key: string;
  category: number;
  method: string;
  name: string;
  unit: string;
  efCo2e: number;
};

export function DefaultFactorsTab({
  fuels,
  gridFactors,
  scope3Factors,
}: {
  fuels: DefaultFuelFactor[];
  gridFactors: DefaultGridFactor[];
  scope3Factors: DefaultScope3Factor[];
}) {
  return (
    <div className="flex flex-col gap-6">
      <Alert>
        <InfoIcon />
        <AlertDescription>
          These are system defaults. You can override any of them per fiscal year inside each
          scope&apos;s &ldquo;Manage factors for this year&rdquo; panel.
        </AlertDescription>
      </Alert>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-foreground">Scope 1 — fuel factors</h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fuel</TableHead>
              <TableHead className="text-right">EF CO2</TableHead>
              <TableHead className="text-right">EF CH4</TableHead>
              <TableHead className="text-right">EF N2O</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {fuels.map((fuel) => (
              <TableRow key={fuel.key}>
                <TableCell className="font-medium">{fuel.name}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {fuel.isRefrigerant ? "—" : fuel.efCo2}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {fuel.isRefrigerant ? "—" : fuel.efCh4}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {fuel.isRefrigerant ? "—" : fuel.efN2o}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-foreground">Scope 2 — grid factors</h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Region</TableHead>
              <TableHead className="text-right">EF (kg CO2e/kWh)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {gridFactors.map((region) => (
              <TableRow key={region.key}>
                <TableCell className="font-medium">{region.name}</TableCell>
                <TableCell className="text-right tabular-nums">{region.efCo2e}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-foreground">Scope 3 — factor library</h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cat</TableHead>
              <TableHead>Item</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead className="text-right">EF (kg CO2e/unit)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {scope3Factors.map((item) => (
              <TableRow key={item.key}>
                <TableCell className="text-muted-foreground">
                  {item.category}: {SCOPE3_CATEGORY_LABELS[item.category]}
                </TableCell>
                <TableCell className="font-medium">{item.name}</TableCell>
                <TableCell className="text-muted-foreground">
                  {SCOPE3_METHOD_LABELS[item.method] ?? item.method}
                </TableCell>
                <TableCell className="text-muted-foreground">{item.unit}</TableCell>
                <TableCell className="text-right tabular-nums">{item.efCo2e}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </div>
  );
}
