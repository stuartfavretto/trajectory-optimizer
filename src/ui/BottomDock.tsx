import { ChevronsUpDown, Layers, PanelBottom } from 'lucide-react';
import { CLUB_PRESETS, type ClubPreset } from '../physics/presets';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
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
import { SidebarTrigger } from '@/components/ui/sidebar';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export type MobileView = 'scene' | 'optimizer';

interface BottomDockProps {
  presetId: string;
  onPreset: (preset: ClubPreset) => void;
  resultsOpen: boolean;
  onResultsToggle: () => void;
  mobileView: MobileView;
  onMobileViewChange: (view: MobileView) => void;
}

const PRESET_INITIALS: Record<string, string> = {
  driver: 'Dr',
  'seven-iron': '7I',
  wedge: 'PW',
};

const DOCK_BUTTON =
  'size-9 rounded-[10px] border-border bg-[#262626]/30 text-foreground shadow-none hover:bg-[#262626]/60';

export function BottomDock({
  presetId,
  onPreset,
  resultsOpen,
  onResultsToggle,
  mobileView,
  onMobileViewChange,
}: BottomDockProps) {
  const activePreset = CLUB_PRESETS.find((preset) => preset.id === presetId);
  const dockTitle = activePreset ? activePreset.name : 'Custom';
  const dockInitials = activePreset ? PRESET_INITIALS[activePreset.id] : 'C';

  return (
    <footer className="fixed inset-x-0 bottom-0 z-40 flex h-[var(--dock-height)] items-center border-t border-border bg-background px-[18px]">
      <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center">
        <div className="justify-self-start">
          <SidebarTrigger
            variant="outline"
            size="icon"
            aria-label="Toggle setup sidebar"
            className={DOCK_BUTTON}
          />
        </div>

        <div className="justify-self-center">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                className="h-11 gap-3 rounded-[10px] px-3 hover:bg-white/5 md:h-12"
              >
                <Avatar className="size-8" aria-hidden="true">
                  <AvatarFallback className="bg-secondary text-xs font-medium text-foreground">
                    {dockInitials}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium text-foreground">{dockTitle}</span>
                <ChevronsUpDown
                  data-icon="inline-end"
                  className="size-4 text-muted-foreground"
                />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side="top"
              align="center"
              sideOffset={8}
              className="w-56 rounded-[10px] border border-border p-1.5"
              aria-label="Tour presets"
            >
              <DropdownMenuLabel className="px-2 py-1 text-xs text-muted-foreground">
                Tour presets
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuRadioGroup
                value={presetId}
                onValueChange={(value) => {
                  const preset = CLUB_PRESETS.find((entry) => entry.id === value);
                  if (preset) onPreset(preset);
                }}
                aria-label="Club preset"
              >
                {CLUB_PRESETS.map((preset) => (
                  <DropdownMenuRadioItem
                    key={preset.id}
                    value={preset.id}
                    className="gap-2 rounded-[6px] py-2 pr-8 pl-2"
                  >
                    <Avatar size="sm" className="size-6" aria-hidden="true">
                      <AvatarFallback className="bg-secondary text-[10px] font-medium text-foreground">
                        {PRESET_INITIALS[preset.id]}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-normal">{preset.name}</span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex items-center gap-2 justify-self-end">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={onResultsToggle}
                aria-pressed={resultsOpen}
                aria-label={resultsOpen ? 'Hide results bar' : 'Show results bar'}
                className={DOCK_BUTTON}
              >
                <PanelBottom data-icon="inline-start" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">
              {resultsOpen ? 'Hide results bar' : 'Show results bar'}
            </TooltipContent>
          </Tooltip>

          <div className="md:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Switch view"
                  className={DOCK_BUTTON}
                >
                  <Layers data-icon="inline-start" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                align="end"
                sideOffset={8}
                className="w-44 rounded-[10px] border border-border p-1.5"
                aria-label="View"
              >
                <DropdownMenuLabel className="px-2 py-1 text-xs text-muted-foreground">
                  View
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuRadioGroup
                  value={mobileView}
                  onValueChange={(value) => onMobileViewChange(value as MobileView)}
                  aria-label="Mobile view"
                >
                  <DropdownMenuRadioItem value="scene" className="rounded-[6px] text-sm">
                    Trajectory
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="optimizer" className="rounded-[6px] text-sm">
                    Optimizer
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </footer>
  );
}
