import { Check, ChevronDown, Globe } from "lucide-react";
import { DropdownMenu as Menu } from "radix-ui";
import { tr, preference, setLanguage, locale } from "@/lib/i18n";

export function Language({ compact = false }: { compact?: boolean }) {
  const options = { auto: tr("跟随系统"), zh: "简体中文", en: "English" };
  const current = locale === "zh-CN" ? options.zh : options.en;
  return (
    <Menu.Root>
      <Menu.Trigger
        className={
          compact
            ? "flex min-h-9 min-w-0 flex-1 items-center gap-2 px-2.5 text-[13px] font-medium hover:bg-foreground/5 data-[state=open]:bg-foreground/5 max-sm:min-h-11"
            : "flex w-full flex-wrap items-center gap-x-3 gap-y-1 py-3"
        }
      >
        {compact ? (
          <>
            <Globe className="size-[18px] shrink-0 text-muted-foreground" />
            <span className="sr-only">{tr("界面语言")}</span>
            <span className="truncate text-foreground">{current}</span>
            <ChevronDown className="size-3.5 shrink-0" />
          </>
        ) : (
          <>
            <span className="app-icon size-[30px] rounded-lg bg-blue-500">
              <Globe />
            </span>
            {tr("界面语言")}
            <span className="ml-auto flex items-center gap-1.5 text-primary">
              {preference === "auto" ? options.auto : current}
              <ChevronDown size={16} />
            </span>
          </>
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          side={compact ? "top" : "bottom"}
          align={compact ? "start" : "end"}
          sideOffset={6}
          collisionPadding={12}
          className="action-menu"
        >
          <Menu.RadioGroup value={preference} onValueChange={setLanguage}>
            {Object.entries(options).map(([value, label]) => (
              <Menu.RadioItem key={value} value={value}>
                {label}
                <Menu.ItemIndicator className="ml-auto text-primary">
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
