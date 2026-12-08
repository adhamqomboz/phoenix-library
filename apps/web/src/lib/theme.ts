export type Theme = "dark" | "light";
export const THEME_COOKIE = "phx_theme";
export const DEFAULT_THEME: Theme = "dark";

export const parseTheme = (value: string | undefined): Theme => (value === "light" ? "light" : DEFAULT_THEME);
