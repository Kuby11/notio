import { ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu';

interface SettingMenuProps {
  icon: LucideIcon;
  label: string;
  value: string;
  children: ReactNode;
}

export function SettingMenu({ icon: Icon, label, value, children }: SettingMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className="hover:bg-muted/60 flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors"
          />
        }
      >
        <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-left">{label}</span>
        <span className="text-muted-foreground max-w-[50%] truncate text-right text-xs">
          {value}
        </span>
        <ChevronRight className="text-muted-foreground size-3.5 shrink-0" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56!">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
