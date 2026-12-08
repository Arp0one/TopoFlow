import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, MoonStar, Sun } from "lucide-react";
import { t, useLanguage, setLanguage, type Language } from "../../i18n";

export type ThemePreference = "light" | "dark";

/** Header theme button: its icon shows where a click leads (a moon to go dark, a sun to go light). */
export function ThemeToggle({ theme, onThemeChange }: { theme: ThemePreference; onThemeChange: (theme: ThemePreference) => void }) {
  const dark = theme === "dark";
  const label = t(dark ? "Passer en mode clair" : "Passer en mode sombre");
  const Icon = dark ? Sun : MoonStar;
  return (
    <button
      type="button"
      className="preferences-button theme-toggle"
      aria-label={label}
      title={label}
      aria-pressed={dark}
      onClick={() => onThemeChange(dark ? "light" : "dark")}
    >
      <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}

const languages: { code: Language; label: string; flag: "fr" | "en" }[] = [
  { code: "fr", label: "Français", flag: "fr" },
  { code: "en", label: "English", flag: "en" },
];

/** Small header language picker: the current flag, code and a chevron open a two-item menu. */
export function LanguageMenu() {
  const language = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    // Escape closes the menu and gives keyboard focus back to the picker.
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);
  const current = languages.find((item) => item.code === language) ?? languages[0];
  const label = `${t("Langue")} : ${current.label}`;
  return (
    <div className="language-menu-wrap" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="language-button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <LanguageFlag flag={current.flag} />
        <span>{current.code.toUpperCase()}</span>
        <ChevronDown className="language-chevron" size={13} aria-hidden="true" />
      </button>
      {open && (
        <div className="language-menu" role="menu" aria-label={t("Langue")}>
          {languages.map((item) => (
            <button
              key={item.code}
              type="button"
              role="menuitemradio"
              aria-checked={item.code === language}
              className="language-menu-item"
              lang={item.code}
              onClick={() => {
                setLanguage(item.code);
                setOpen(false);
              }}
            >
              <LanguageFlag flag={item.flag} />
              <span>{item.label}</span>
              {item.code === language && <Check size={15} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function LanguageFlag({ flag }: { flag: "fr" | "en" }) {
  return (
    <svg className="language-flag" viewBox="0 0 30 20" aria-hidden="true">
      {flag === "fr" ? (
        <>
          <path fill="#fff" d="M0 0h30v20H0z" />
          <path fill="#002395" d="M0 0h10v20H0z" />
          <path fill="#ed2939" d="M20 0h10v20H20z" />
        </>
      ) : (
        <>
          <path fill="#012169" d="M0 0h30v20H0z" />
          <path stroke="#fff" strokeWidth="5" d="m0 0 30 20M30 0 0 20" />
          <path stroke="#c8102e" strokeWidth="2" d="m0 0 30 20M30 0 0 20" />
          <path stroke="#fff" strokeWidth="7" d="M15 0v20M0 10h30" />
          <path stroke="#c8102e" strokeWidth="4" d="M15 0v20M0 10h30" />
        </>
      )}
    </svg>
  );
}
