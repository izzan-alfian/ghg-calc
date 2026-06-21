import Link from "next/link";
import { SettingsIcon } from "lucide-react";

import { logoutAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";

export function UserMenu({ email }: { email: string }) {
  return (
    <div className="flex flex-col border-t border-sidebar-border">
      <Link
        href="/settings"
        className="flex items-center gap-2 px-3 py-2 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
      >
        <SettingsIcon className="size-4" />
        Settings
      </Link>
      <div className="flex items-center justify-between gap-2 px-3 py-3">
        <span className="truncate text-sm text-sidebar-foreground/80">{email}</span>
        <form action={logoutAction}>
          <Button type="submit" variant="ghost" size="sm">
            Log out
          </Button>
        </form>
      </div>
    </div>
  );
}
