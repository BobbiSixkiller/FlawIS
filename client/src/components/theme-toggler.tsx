"use client";

import ExpandablePicker from "@/components/expandable-picker";
import Icon, { type IconName } from "@/components/icon";
import { useTranslation } from "@/hooks/use-translation";
import { useThemePreference } from "@/hooks/use-theme-preference";
import type { ThemePreference } from "@/lib/theme";

const options = [
  { value: "light", icon: "sun" },
  { value: "system", icon: "computer-desktop" },
  { value: "dark", icon: "moon" },
] as const satisfies readonly { value: ThemePreference; icon: IconName }[];

export default function ThemeToggler({
  lng,
  className,
}: {
  lng: string;
  className?: string;
}) {
  const { t } = useTranslation(lng, "dashboard");
  const { pending, preference, setPreference } = useThemePreference();

  return (
    <ExpandablePicker
      className={className}
      label={t("theme.label")}
      value={preference}
      pending={pending}
      options={options.map(({ value, icon }) => ({
        value,
        label: t(`theme.${value}`),
        children: <Icon name={icon} className="size-5" aria-hidden="true" />,
        onSelect: () => setPreference(value),
      }))}
    />
  );
}
