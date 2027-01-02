import { useId, type ComponentProps } from "react";
import { Check, ChevronDown } from "lucide-react";
import { DropdownMenu as Menu } from "radix-ui";
import { cn } from "@/lib/utils";

type Props = Pick<
  ComponentProps<"button">,
  "id" | "name" | "className" | "disabled" | "children" | "aria-label" | "aria-describedby" | "aria-invalid"
> & {
  value: string;
  options: Record<string, string>;
  onValueChange: (value: string) => void;
  side?: "top" | "bottom";
  align?: "start" | "end";
};

export function Select({
  name,
  value,
  options,
  onValueChange,
  side,
  align = "start",
  className,
  children,
  ...props
}: Props) {
  const valueId = useId();
  const description = props["aria-describedby"];
  return (
    <Menu.Root>
      {name && <input type="hidden" name={name} value={value} disabled={props.disabled} />}
      <Menu.Trigger
        {...props}
        aria-describedby={children ? description : [valueId, description].filter(Boolean).join(" ")}
        className={cn(!children && "control flex items-center justify-between gap-2 disabled:opacity-45", className)}
      >
        {children ?? (
          <>
            <span id={valueId} className="truncate">{options[value] ?? value}</span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          </>
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          {...(props.id && { "aria-labelledby": props.id })}
          side={side}
          align={align}
          sideOffset={6}
          collisionPadding={12}
          className="action-menu max-h-[min(70dvh,var(--radix-dropdown-menu-content-available-height))] max-w-[min(85vw,330px)] overflow-y-auto"
        >
          <Menu.RadioGroup
            value={value}
            onValueChange={(next) => {
              if (next !== value) onValueChange(next);
            }}
          >
            {Object.entries(options).map(([key, label]) => (
              <Menu.RadioItem key={key} value={key}>
                <span className="wrap-anywhere">{label}</span>
                <Menu.ItemIndicator className="ml-auto shrink-0 text-primary">
                  <Check />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
