"use client";

import ExpandablePicker from "@/components/expandable-picker";
import {
  cookieName,
  getLocaleCookieDomain,
  getLocalizedPath,
  languages,
  localePreferenceMaxAge,
} from "@/lib/i18n/settings";
import { useTranslation } from "@/hooks/use-translation";
import Image from "next/image";
import { useParams, usePathname, useRouter } from "next/navigation";

function saveLocalePreference(lng: string) {
  const { hostname, protocol } = window.location;
  const cookieDomain = getLocaleCookieDomain(hostname);
  const domain = cookieDomain ? `; Domain=${cookieDomain}` : "";
  const secure = protocol === "https:" ? "; Secure" : "";

  document.cookie = `${cookieName}=${encodeURIComponent(lng)}; Path=/; Max-Age=${localePreferenceMaxAge}; SameSite=Lax${domain}${secure}`;
}

export default function LngSwitcher({
  variant = "compact",
}: {
  variant?: "compact" | "sidebar";
}) {
  const path = usePathname();
  const { lng } = useParams<{ lng: string }>();
  const router = useRouter();
  const { t } = useTranslation(lng, "dashboard");
  const otherLocales = languages.filter((locale) => locale !== lng);

  // Keep the active flag at the fixed edge when the picker expands.
  const locales =
    variant === "sidebar" ? [lng, ...otherLocales] : [...otherLocales, lng];

  return (
    <ExpandablePicker
      key={lng}
      label={t("language")}
      value={lng}
      options={locales.map((locale) => ({
        value: locale,
        label: t(locale),
        children: (
          <Image alt="" src={`/images/${locale}.svg`} width={20} height={20} />
        ),
        onSelect: () => {
          saveLocalePreference(locale);
          router.push(getLocalizedPath(path, locale));
        },
      }))}
    />
  );
}
