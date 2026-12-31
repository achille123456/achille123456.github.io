export type Obj = Record<string, unknown> & { type: string; id: string };
export interface Sign {
  v: string;
  from: string;
  why: string;
  src: string;
  url?: string;
  conf: number;
  type?: string;
}
export interface Paper {
  name: string;
  at: string;
  url?: string;
  src: string;
  sum?: string;
  kind?: string;
}
export function uid(type: string, name: string): Promise<string>;
export function pattern(raw: string): string | null | undefined;
export function base(type: string, key: string, at: string): Promise<Obj>;
export function indicators(l: Sign[], paper?: Paper): Promise<Obj[]>;
export function report(p: Paper, on: Obj[]): Promise<Obj[]>;
export function flaw(c: { c: string; w: string; pub: string | null; a?: string }): Promise<Obj>;
export function crew(
  a: { id: string; name: string; alias: string[]; what: string; url?: string },
  at: string,
): Promise<Obj>;
export function family(name: string, at: string, ransomware?: boolean): Promise<Obj>;
export function technique(id: string, name: string, at: string): Promise<Obj>;
export function bundle(l: Obj[], id?: string): Promise<{ type: 'bundle'; id: string; objects: Obj[] }>;
export function relation(
  from: Obj,
  to: Obj,
  kind: string,
  at: string,
  o: { conf: number; src: string; why?: string; url?: string },
): Promise<Obj>;
