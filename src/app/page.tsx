import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-semibold text-foreground">GHG Calculator</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Phase 0 checkpoint: Tailwind theme, shadcn/ui, and the database are wired up.
        Auth and projects land in the next phases.
      </p>
      <Button>Create your first project</Button>
    </div>
  );
}
