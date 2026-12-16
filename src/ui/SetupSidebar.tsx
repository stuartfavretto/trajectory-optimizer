import { Settings, X } from 'lucide-react';
import type { ClubPreset } from '../physics/presets';
import type { ShotInput } from '../physics/types';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sidebar, SidebarHeader, useSidebar } from '@/components/ui/sidebar';
import type { UnitSystem } from './display';
import { ShotForm, type SettingsTab } from './ShotForm';

interface SetupSidebarProps {
  input: ShotInput;
  units: UnitSystem;
  presetId: string;
  dirty: boolean;
  tab: SettingsTab;
  onUnitsChange: (units: UnitSystem) => void;
  onChange: (patch: Partial<ShotInput>) => void;
  onPreset: (preset: ClubPreset) => void;
  onTabChange: (tab: SettingsTab) => void;
  onSimulate: () => void;
  onReset: () => void;
}

export function SetupSidebar({
  input,
  units,
  presetId,
  dirty,
  tab,
  onUnitsChange,
  onChange,
  onPreset,
  onTabChange,
  onSimulate,
  onReset,
}: SetupSidebarProps) {
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <Sidebar
      collapsible="offcanvas"
      className="h-[calc(100dvh-var(--dock-height))] border-sidebar-border"
    >
      <SidebarHeader className="flex h-[68px] shrink-0 flex-row items-center justify-between gap-2 px-4 py-0">
        <span className="text-base font-medium text-foreground">Ball Flight Optimizer</span>
        <div className="flex items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Display units"
                className="size-8 rounded-[10px] border-border bg-[#262626]/30 text-foreground shadow-none hover:bg-[#262626]/60"
              >
                <Settings data-icon="inline-start" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={6}
              className="w-40 rounded-[10px] border border-border p-1"
            >
              <DropdownMenuLabel className="px-2 py-1 text-xs text-muted-foreground">
                Units
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuRadioGroup
                value={units}
                onValueChange={(value) => onUnitsChange(value as UnitSystem)}
                aria-label="Display units"
              >
                <DropdownMenuRadioItem value="imperial" className="rounded-[6px] text-sm">
                  mph · yd
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="metric" className="rounded-[6px] text-sm">
                  m/s · m
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          {isMobile && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Close setup"
              onClick={() => setOpenMobile(false)}
              className="size-8 rounded-[10px] text-muted-foreground hover:bg-[#262626]/60 hover:text-foreground"
            >
              <X data-icon="inline-start" />
            </Button>
          )}
        </div>
      </SidebarHeader>
      <ShotForm
        input={input}
        units={units}
        presetId={presetId}
        dirty={dirty}
        tab={tab}
        onChange={onChange}
        onPreset={onPreset}
        onTabChange={onTabChange}
        onSimulate={onSimulate}
        onReset={onReset}
      />
    </Sidebar>
  );
}
