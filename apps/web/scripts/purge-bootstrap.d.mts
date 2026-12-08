export const FULL_PATH: string;
export const OUT_PATH: string;
export function collectSourceTokens(dir?: string): Set<string>;
export function purgeBootstrap(fullCss: string, usedTokens: Set<string>): string;
