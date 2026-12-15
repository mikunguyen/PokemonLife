import type {
  BuildGenerationMeta,
  BuildPokemonListItem,
  BuildPokemonDetail,
  BuildStatsConfig,
  BuildNatureInfo,
  CalculatedStats,
  ValidateBuildRequest,
  ValidateBuildResponse,
  TeamData,
  SaveTeamPayload,
  BuildMoveItem,
  BuildItemInfo,
  BuildAbilityInfo
} from '../types/build';

export class BuildApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'BuildApiError';
    this.status = status;
  }
}

export function getBuildErrorMessage(err: unknown, fallback = 'Không thể tải dữ liệu Build.'): string {
  if (err instanceof Error) return err.message;
  return fallback;
}

async function fetchJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include'
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const data = (await res.json()) as Record<string, unknown>;
      if (typeof data.message === 'string' && data.message) msg = data.message;
      else if (typeof data.error === 'string' && data.error) msg = data.error;
    } catch {
      // Fallback non-JSON error
    }
    throw new BuildApiError(res.status, msg);
  }
  return res.json() as Promise<T>;
}

export const buildApi = {
  getMeta(generation: number): Promise<BuildGenerationMeta> {
    return fetchJson<BuildGenerationMeta>(`/api/build/meta?generation=${generation}`);
  },

  getPokemonList(generation: number, filters?: { search?: string; type?: string; tier?: string }): Promise<BuildPokemonListItem[]> {
    const params = new URLSearchParams({ generation: String(generation) });
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    if (filters?.type && filters.type !== 'All') params.set('type', filters.type);
    if (filters?.tier && filters.tier !== 'All') params.set('tier', filters.tier);
    return fetchJson<BuildPokemonListItem[]>(`/api/build/pokemon?${params.toString()}`);
  },

  getPokemonDetail(pokemonId: number, generation: number, formatCode?: string): Promise<BuildPokemonDetail> {
    const params = new URLSearchParams({ generation: String(generation) });
    if (formatCode) params.set('formatCode', formatCode);
    return fetchJson<BuildPokemonDetail>(`/api/build/pokemon/${pokemonId}?${params.toString()}`);
  },

  validateBuild(req: ValidateBuildRequest): Promise<ValidateBuildResponse> {
    return fetchJson<ValidateBuildResponse>('/api/build/validate', {
      method: 'POST',
      body: JSON.stringify(req)
    });
  },

  // Team Builder SQLite APIs (Authenticated)
  getMyTeams(generation?: number): Promise<TeamData[]> {
    const qs = generation ? `?generation=${generation}` : '';
    return fetchJson<TeamData[]>(`/api/teams${qs}`);
  },

  createTeam(payload: SaveTeamPayload): Promise<TeamData> {
    return fetchJson<TeamData>('/api/teams', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  updateTeam(teamId: number, payload: SaveTeamPayload): Promise<TeamData> {
    return fetchJson<TeamData>(`/api/teams/${teamId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  deleteTeam(teamId: number): Promise<void> {
    return fetchJson<void>(`/api/teams/${teamId}`, {
      method: 'DELETE'
    });
  }
};

// ============================================================================
// Pure Generation-Accurate Stat Calculation Helpers (Gen 1-2 vs Gen 3)
// ============================================================================
export function computeGen12HpDv(atk: number, def: number, spe: number, spc: number): number {
  return ((atk & 1) << 3) | ((def & 1) << 2) | ((spe & 1) << 1) | (spc & 1);
}

function calcGen12SingleStat(baseStat: number, dv: number, statExp: number, level: number, isHp: boolean): number {
  const clampedSe = Math.max(0, Math.min(65535, statExp));
  const evBonus = Math.floor(Math.ceil(Math.sqrt(clampedSe)) / 4);
  const core = Math.floor((((baseStat + dv) * 2 + evBonus) * level) / 100);
  return isHp ? core + level + 10 : core + 5;
}

function calcGen3OtherStat(baseStat: number, iv: number, ev: number, level: number, mult: number): number {
  const preNature = Math.floor(((2 * baseStat + iv + Math.floor(ev / 4)) * level) / 100) + 5;
  return Math.floor(preNature * mult);
}

function getNatureMultiplier(nature: BuildNatureInfo | undefined, statSlug: string): number {
  if (!nature) return 1.0;
  if (nature.increasedStat?.toLowerCase() === statSlug && nature.decreasedStat?.toLowerCase() !== statSlug) return 1.1;
  if (nature.decreasedStat?.toLowerCase() === statSlug && nature.increasedStat?.toLowerCase() !== statSlug) return 0.9;
  return 1.0;
}

export function calculateLocalStats(
  generation: number,
  detail: BuildPokemonDetail,
  statsConfig: BuildStatsConfig,
  natureName: string | null | undefined,
  naturesList: BuildNatureInfo[]
): CalculatedStats {
  const level = Math.max(1, Math.min(100, statsConfig.level || 100));

  if (generation <= 2) {
    const dvs = statsConfig.dvs || {};
    const se = statsConfig.statExp || {};
    const dvAtk = dvs.atk ?? 15;
    const dvDef = dvs.def ?? 15;
    const dvSpc = dvs.spc ?? 15;
    const dvSpe = dvs.spe ?? 15;
    const dvHp = computeGen12HpDv(dvAtk, dvDef, dvSpe, dvSpc);

    const spa = calcGen12SingleStat(detail.baseSpA, dvSpc, se.spc ?? 65535, level, false);
    return {
      hp: calcGen12SingleStat(detail.baseHp, dvHp, se.hp ?? 65535, level, true),
      atk: calcGen12SingleStat(detail.baseAtk, dvAtk, se.atk ?? 65535, level, false),
      def: calcGen12SingleStat(detail.baseDef, dvDef, se.def ?? 65535, level, false),
      spA: spa,
      spD: generation === 1 ? spa : calcGen12SingleStat(detail.baseSpD, dvSpc, se.spc ?? 65535, level, false),
      spe: calcGen12SingleStat(detail.baseSpe, dvSpe, se.spe ?? 65535, level, false)
    };
  }

  const ivs = statsConfig.ivs || {};
  const evs = statsConfig.evs || {};
  const nat = naturesList.find(n => n.name.toLowerCase() === (natureName || '').toLowerCase());

  const hp = detail.speciesId === 292
    ? 1
    : Math.floor(((2 * detail.baseHp + (ivs.hp ?? 31) + Math.floor((evs.hp ?? 0) / 4)) * level) / 100) + level + 10;

  return {
    hp,
    atk: calcGen3OtherStat(detail.baseAtk, ivs.atk ?? 31, evs.atk ?? 0, level, getNatureMultiplier(nat, 'attack')),
    def: calcGen3OtherStat(detail.baseDef, ivs.def ?? 31, evs.def ?? 0, level, getNatureMultiplier(nat, 'defense')),
    spA: calcGen3OtherStat(detail.baseSpA, ivs.spa ?? 31, evs.spa ?? 0, level, getNatureMultiplier(nat, 'special-attack')),
    spD: calcGen3OtherStat(detail.baseSpD, ivs.spd ?? 31, evs.spd ?? 0, level, getNatureMultiplier(nat, 'special-defense')),
    spe: calcGen3OtherStat(detail.baseSpe, ivs.spe ?? 31, evs.spe ?? 0, level, getNatureMultiplier(nat, 'speed'))
  };
}

// ============================================================================
// Standard Showdown Text Exporter for Gen 1-3 Teams
// ============================================================================
export function exportTeamToShowdownText(
  teamName: string,
  generation: number,
  formatCode: string,
  members: TeamData['members'],
  movesList: BuildMoveItem[],
  itemsList: BuildItemInfo[],
  abilitiesList: BuildAbilityInfo[]
): string {
  const moveMap = new Map(movesList.map(m => [m.moveSlug, m.name]));
  const itemMap = new Map(itemsList.map(i => [i.itemSlug, i.name]));
  const abilMap = new Map(abilitiesList.map(a => [a.abilitySlug, a.name]));

  const lines: string[] = [`=== [${formatCode}] ${teamName} (Gen ${generation}) ===`, ''];

  for (const m of members) {
    const itemSuffix = generation >= 2 && m.itemSlug ? ` @ ${itemMap.get(m.itemSlug) || m.itemSlug}` : '';
    const header = m.nickname ? `${m.nickname} (${m.displayName})${itemSuffix}` : `${m.displayName}${itemSuffix}`;
    lines.push(header);

    if (generation === 3 && m.abilitySlug) {
      lines.push(`Ability: ${abilMap.get(m.abilitySlug) || m.abilitySlug}`);
    }
    if (m.level && m.level !== 100) {
      lines.push(`Level: ${m.level}`);
    }

    if (generation === 3) {
      const evs = m.statsConfig?.evs || {};
      const evParts: string[] = [];
      if (evs.hp) evParts.push(`${evs.hp} HP`);
      if (evs.atk) evParts.push(`${evs.atk} Atk`);
      if (evs.def) evParts.push(`${evs.def} Def`);
      if (evs.spa) evParts.push(`${evs.spa} SpA`);
      if (evs.spd) evParts.push(`${evs.spd} SpD`);
      if (evs.spe) evParts.push(`${evs.spe} Spe`);
      if (evParts.length > 0) lines.push(`EVs: ${evParts.join(' / ')}`);
      if (m.nature) lines.push(`${m.nature} Nature`);

      const ivs = m.statsConfig?.ivs || {};
      const ivParts: string[] = [];
      if (ivs.hp !== undefined && ivs.hp !== 31) ivParts.push(`${ivs.hp} HP`);
      if (ivs.atk !== undefined && ivs.atk !== 31) ivParts.push(`${ivs.atk} Atk`);
      if (ivs.def !== undefined && ivs.def !== 31) ivParts.push(`${ivs.def} Def`);
      if (ivs.spa !== undefined && ivs.spa !== 31) ivParts.push(`${ivs.spa} SpA`);
      if (ivs.spd !== undefined && ivs.spd !== 31) ivParts.push(`${ivs.spd} SpD`);
      if (ivs.spe !== undefined && ivs.spe !== 31) ivParts.push(`${ivs.spe} Spe`);
      if (ivParts.length > 0) lines.push(`IVs: ${ivParts.join(' / ')}`);
    } else {
      const dvs = m.statsConfig?.dvs || {};
      const dvParts: string[] = [];
      if (dvs.atk !== undefined && dvs.atk !== 15) dvParts.push(`${dvs.atk} Atk`);
      if (dvs.def !== undefined && dvs.def !== 15) dvParts.push(`${dvs.def} Def`);
      if (dvs.spc !== undefined && dvs.spc !== 15) dvParts.push(`${dvs.spc} Spc`);
      if (dvs.spe !== undefined && dvs.spe !== 15) dvParts.push(`${dvs.spe} Spe`);
      if (dvParts.length > 0) lines.push(`DVs: ${dvParts.join(' / ')}`);
    }

    for (const mv of m.moves) {
      lines.push(`- ${moveMap.get(mv) || mv}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}
