// 実績の CREDIT（CLIENT / 役割ごとのメンバー / SCOPE / 名前付き TERM）。
// 管理画面では選択式で編集し、公開ページでは今の表示形式（CREDIT・SCOPE・TERM の行）に変換して出す。
// 既存5件と既存のロゴアーカイブ8件は表示行のまま持っているので、編集画面ではそこから読み取って初期値にする。
import type { Json } from '@/types/supabase';

export interface WorkCreditRole {
  role: string;
  members: string[];
}

export interface WorkCreditTerm {
  /** 段階の名前（例: NEST BIWAKO）。1段階だけなら空 */
  name: string;
  /** 例: 2025.12 ~ 2026.4 */
  period: string;
}

export interface WorkCredit {
  client: string;
  roles: WorkCreditRole[];
  scope: string[];
  terms: WorkCreditTerm[];
}

export type CreditGroup = { label: string; lines: string[] };

export const EMPTY_CREDIT: WorkCredit = { client: '', roles: [], scope: [], terms: [] };

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** 空の行を落として前後の空白を取る（保存・比較の前に通す） */
export function normalizeCredit(credit: WorkCredit): WorkCredit {
  return {
    client: credit.client.trim(),
    roles: credit.roles
      .map((r) => ({ role: r.role.trim(), members: r.members.map((m) => m.trim()).filter(Boolean) }))
      .filter((r) => r.role || r.members.length > 0),
    scope: credit.scope.map((s) => s.trim()).filter(Boolean),
    terms: credit.terms
      .map((t) => ({ name: t.name.trim(), period: t.period.trim() }))
      .filter((t) => t.name || t.period),
  };
}

export function isEmptyCredit(credit: WorkCredit): boolean {
  const c = normalizeCredit(credit);
  return !c.client && c.roles.length === 0 && c.scope.length === 0 && c.terms.length === 0;
}

/** DB の jsonb から読む。形が違うものは null（＝未設定） */
export function parseWorkCredit(value: Json | null | undefined): WorkCredit | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const o = value as Record<string, unknown>;
  const roles = Array.isArray(o.roles)
    ? o.roles.flatMap((r) => {
        if (!r || typeof r !== 'object') return [];
        const ro = r as Record<string, unknown>;
        const members = Array.isArray(ro.members) ? ro.members.map(str).filter(Boolean) : [];
        return [{ role: str(ro.role), members }];
      })
    : [];
  const scope = Array.isArray(o.scope) ? o.scope.map(str).filter(Boolean) : [];
  const terms = Array.isArray(o.terms)
    ? o.terms.flatMap((t) => {
        if (!t || typeof t !== 'object') return [];
        const to = t as Record<string, unknown>;
        return [{ name: str(to.name), period: str(to.period) }];
      })
    : [];
  return normalizeCredit({ client: str(o.client), roles, scope, terms });
}

function roleLine(r: WorkCreditRole): string {
  return `${r.role} : ${r.members.join(' / ')}`;
}

function termLine(t: WorkCreditTerm): string {
  return t.name ? `${t.name} : ${t.period}` : t.period;
}

/** 詳細ページの CREDIT 欄（WorkCreditList の groups）に変換する */
export function creditToGroups(credit: WorkCredit): CreditGroup[] {
  const c = normalizeCredit(credit);
  const groups: CreditGroup[] = [];
  const creditLines = [...(c.client ? [`CLIENT : ${c.client}`] : []), ...c.roles.map(roleLine)];
  if (creditLines.length > 0) groups.push({ label: 'CREDIT', lines: creditLines });
  if (c.scope.length > 0) groups.push({ label: 'SCOPE', lines: [c.scope.join(' / ')] });
  if (c.terms.length > 0) groups.push({ label: 'TERM', lines: c.terms.map(termLine) });
  return groups;
}

/** ロゴアーカイブの CREDIT 表示行に変換する（<CREDIT> / 1行 / <SCOPE> … / <TERM> …） */
export function creditToArchiveLines(credit: WorkCredit): string[] {
  const c = normalizeCredit(credit);
  const lines: string[] = [];
  const parts = [...(c.client ? [`CLIENT : ${c.client}`] : []), ...c.roles.map(roleLine)];
  if (parts.length > 0) lines.push('<CREDIT>', parts.join(' | '));
  if (c.scope.length > 0) lines.push(`<SCOPE> ${c.scope.join(' / ')}`);
  if (c.terms.length > 0) lines.push(`<TERM> ${c.terms.map(termLine).join(' | ')}`);
  return lines;
}

/** 「ROLE : A / B」「ROLE : A , B」を役割とメンバーに分ける。役割名にも「 / 」が入るので最後の「 : 」で切る */
function parseRoleText(text: string): { role: string; members: string[] } | null {
  const index = text.lastIndexOf(' : ');
  if (index < 0) return null;
  const role = text.slice(0, index).trim();
  const members = text
    .slice(index + 3)
    .split(/\s+[/,]\s+/)
    .map((m) => m.trim())
    .filter(Boolean);
  return { role, members };
}

function parseTermText(text: string): WorkCreditTerm {
  const index = text.lastIndexOf(' : ');
  return index < 0
    ? { name: '', period: text.trim() }
    : { name: text.slice(0, index).trim(), period: text.slice(index + 3).trim() };
}

function addCreditPart(credit: WorkCredit, text: string) {
  const parsed = parseRoleText(text);
  if (!parsed) return;
  if (parsed.role === 'CLIENT') {
    credit.client = parsed.members.join(' / ');
  } else {
    credit.roles.push(parsed);
  }
}

/** 既存の詳細ページの CREDIT 欄から読み取る（編集画面の初期値） */
export function groupsToCredit(groups: CreditGroup[]): WorkCredit {
  const credit: WorkCredit = { client: '', roles: [], scope: [], terms: [] };
  for (const group of groups) {
    if (group.label === 'CREDIT') {
      group.lines.forEach((line) => addCreditPart(credit, line));
    } else if (group.label === 'SCOPE') {
      credit.scope.push(...group.lines.flatMap((line) => line.split(' / ')));
    } else if (group.label === 'TERM') {
      credit.terms.push(...group.lines.map(parseTermText));
    }
  }
  return normalizeCredit(credit);
}

/** 既存のロゴアーカイブの表示行から読み取る（編集画面の初期値） */
export function archiveLinesToCredit(lines: string[]): WorkCredit {
  const credit: WorkCredit = { client: '', roles: [], scope: [], terms: [] };
  let section: 'credit' | 'scope' | 'term' | null = null;
  for (const raw of lines) {
    let line = raw.trim();
    const tag = line.match(/^<(CREDIT|SCOPE|TERM)>\s*/);
    if (tag) {
      section = tag[1].toLowerCase() as 'credit' | 'scope' | 'term';
      line = line.slice(tag[0].length);
    }
    if (!line || !section) continue;
    const parts = line.split(/\s*\|\s*/).filter(Boolean);
    if (section === 'credit') parts.forEach((p) => addCreditPart(credit, p));
    if (section === 'scope') credit.scope.push(...parts.flatMap((p) => p.split(' / ')));
    if (section === 'term') credit.terms.push(...parts.map(parseTermText));
  }
  return normalizeCredit(credit);
}

export function sameCredit(a: WorkCredit, b: WorkCredit): boolean {
  return JSON.stringify(normalizeCredit(a)) === JSON.stringify(normalizeCredit(b));
}
