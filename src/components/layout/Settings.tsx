import { Link } from '@tanstack/react-router'
import { useSelector } from '@tanstack/react-store'
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '#/components/ui/popover'
import { Switch } from '#/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { NAV_APPS, navAppLabel } from '#/lib/directions'
import { appVersion } from '#/lib/version'
import { prefsStore, setCostco, setNavApp } from '#/stores/prefs'
import { setThemePreference, themeStore } from '#/stores/theme'
import { getLocale, setLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { NavApp } from '#/lib/directions'
import type { ThemePreference } from '#/stores/theme'
import type { Locale } from '#/paraglide/runtime'

const THEMES = [
  { value: 'system', label: m.theme_system },
  { value: 'light', label: m.theme_light },
  { value: 'dark', label: m.theme_dark },
] as const

const LANGUAGES = [
  { value: 'fr', label: () => 'Français' },
  { value: 'en', label: () => 'English' },
] as const

/** Everything that can be set, for every page, in one place. */
export default function Settings({ trigger }: { trigger: React.ReactNode }) {
  const theme = useSelector(themeStore, (s) => s.preference)
  const costco = useSelector(prefsStore, (s) => s.costco)
  const navApp = useSelector(prefsStore, (s) => s.navApp)
  return (
    // Only mounted once someone opened it.
    <Popover defaultOpen>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={12}
        className="w-88 max-w-[calc(100vw-1.5rem)] gap-5 p-5"
      >
        <PopoverTitle>{m.settings()}</PopoverTitle>
        <label className="flex items-center gap-4">
          <span className="flex-1">
            <span className="block font-medium">{m.settings_costco()}</span>
            <span className="block text-[13px] text-muted-foreground">
              {m.settings_costco_detail()}
            </span>
          </span>
          <Switch checked={costco} onCheckedChange={setCostco} />
        </label>
        <Choice
          label={m.settings_directions()}
          value={navApp}
          onChange={(value) => setNavApp(value as NavApp)}
          options={NAV_APPS.map((app) => ({
            value: app,
            label: () => navAppLabel(app, getLocale()),
          }))}
        />
        <Choice
          label={m.language_label()}
          value={getLocale()}
          onChange={(value) => void setLocale(value as Locale)}
          options={LANGUAGES}
        />
        <Choice
          label={m.theme_label()}
          value={theme}
          onChange={(value) => setThemePreference(value as ThemePreference)}
          options={THEMES}
        />
        <Link
          to="/changelog"
          className="flex justify-between rounded-md border-t pt-4 text-[13px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {m.settings_news()}
          <span>{m.app_version({ version: appVersion })}</span>
        </Link>
      </PopoverContent>
    </Popover>
  )
}

function Choice({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: ReadonlyArray<{ value: string; label: () => string }>
}) {
  return (
    <div className="grid gap-2">
      <span className="font-medium">{label}</span>
      <ToggleGroup
        type="single"
        value={value}
        onValueChange={(next) => next && onChange(next)}
        aria-label={label}
        className="w-full"
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className="flex-1 px-2 text-[13px]"
          >
            {option.label()}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}
