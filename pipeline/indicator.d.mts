export type Kind = 'ip' | 'domain' | 'url' | 'md5' | 'sha1' | 'sha256' | 'cve';
export function ip4(s: string): string;
export function refang(s: unknown): string;
export function indicator(raw: unknown): { kind: Kind; value: string } | null;
export function ip6(s: string): string;
export function v6(s: string): bigint | null;
