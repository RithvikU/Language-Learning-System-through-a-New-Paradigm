import { t } from "@/app/i18n.ts";
import { ToggleGroup, ToggleGroupItem } from "@mh/ui/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@mh/ui/components/tooltip";
import { presentationModes } from "./modes/registry.tsx";

/** Segmented control for picking a presentation "taste". */
export function ModeSwitcher({
  value,
  onValueChange,
}: {
  value: string;
  onValueChange: (modeId: string) => void;
}) {
  return (
    <ToggleGroup
      aria-label={t("Display mode")}
      variant="outline"
      spacing={0}
      value={[value]}
      onValueChange={(next) => {
        const [modeId] = next;
        if (modeId) onValueChange(modeId);
      }}
    >
      {presentationModes.map((mode) => (
        <Tooltip key={mode.id}>
          <TooltipTrigger
            render={
              <ToggleGroupItem
                value={mode.id}
                aria-label={mode.label}
                className="aria-pressed:bg-primary aria-pressed:text-primary-foreground data-pressed:bg-primary data-pressed:text-primary-foreground"
              />
            }
          >
            <mode.icon data-icon="inline-start" />
            <span className="hidden sm:inline">{mode.label}</span>
          </TooltipTrigger>
          <TooltipContent>{mode.description}</TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  );
}
