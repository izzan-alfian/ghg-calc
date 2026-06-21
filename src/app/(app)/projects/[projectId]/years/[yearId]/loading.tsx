import { Skeleton } from "@/components/ui/skeleton";

export default function FiscalYearLoading() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-col gap-3 border-b border-border p-6">
        <Skeleton className="h-6 w-48" />
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-32 rounded-lg" />
          ))}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-6">
        <Skeleton className="h-8 w-64" />
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
