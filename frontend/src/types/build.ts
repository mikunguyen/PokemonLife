// ============================================================================
// TypeScript Definitions for Pokémon Build Gen 1-3 & Team Builder
// ============================================================================

export interface BuildAbilityItem {
  abilitySlug: string;
  name: string;
  shortEffect: string;
  slot: number;
}

export interface BuildMoveItem {
  moveSlug: string;
  name: string;
  type: string;
  category: 'Physical' | 'Special' | 'Status' | string;
  power: number | null;
  accuracy: number | null;
  pp: number;
  priority: number;
  description: string;
}

export interface BuildLearnableMove extends BuildMoveItem {
  methods: string[];
}

export interface BuildItemInfo {
  itemSlug: string;
  name: string;
  description: string;
  effect: string;
  spriteUrl?: string | null;
}

export interface BuildAbilityInfo {
  abilitySlug: string;
  name: string;
  shortEffect: string;
  description: string;
}

export interface BuildNatureInfo {
  name: string;
  displayName: string;
  increasedStat?: string | null;
  decreasedStat?: string | null;
}

export interface BuildFormatInfo {
  code: string;
  generation: number;
  name: string;
  category: string;
  rulesetSummary?: string | null;
  isDefault: boolean;
}

export interface BuildMechanicsInfo {
  generation: number;
  name: string;
  hasAbilities: boolean;
  hasHeldItems: boolean;
  hasNatures: boolean;
  unifiedSpecialStat: boolean;
  statSystem: 'dv-statexp' | 'iv-ev';
  physicalSpecialRule: string;
  maxSpeciesId: number;
  maxEvTotal: number;
  maxEvPerStat: number;
  maxIv: number;
}

export interface BuildGenerationMeta {
  mechanics: BuildMechanicsInfo;
  formats: BuildFormatInfo[];
  items: BuildItemInfo[];
  abilities: BuildAbilityInfo[];
  natures: BuildNatureInfo[];
  moves: BuildMoveItem[];
  dataSources: string[];
}

export interface BuildPokemonListItem {
  pokemonId: number;
  speciesId: number;
  pokedexNumber: string;
  displayName: string;
  formName?: string | null;
  artworkUrl?: string | null;
  spriteUrl?: string | null;
  types: string[];
  tier: string;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  baseSpA: number;
  baseSpD: number;
  baseSpe: number;
  presetCount: number;
  hasCompetitivePreset: boolean;
}

export interface BuildStatsConfig {
  mode: 'dv-statexp' | 'iv-ev';
  level: number;
  dvs?: Record<string, number>;
  statExp?: Record<string, number>;
  ivs?: Record<string, number>;
  evs?: Record<string, number>;
}

export interface BuildPreset {
  id: number;
  generation: number;
  formatCode: string;
  pokemonId: number;
  speciesId: number;
  setName: string;
  buildSourceType: 'Competitive Analysis' | 'Recommended' | 'Basic Suggested Build' | string;
  role: string;
  abilitySlug?: string | null;
  itemSlug?: string | null;
  nature?: string | null;
  moves: string[];
  statsConfig: BuildStatsConfig;
  tacticalNotes: string;
  pros?: string | null;
  cons?: string | null;
  sourceAttribution: string;
}

export interface BuildPokemonDetail {
  generation: number;
  pokemonId: number;
  speciesId: number;
  pokedexNumber: string;
  showdownId: string;
  displayName: string;
  formName?: string | null;
  artworkUrl?: string | null;
  spriteUrl?: string | null;
  types: string[];
  tier: string;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  baseSpA: number;
  baseSpD: number;
  baseSpe: number;
  abilities: BuildAbilityItem[];
  learnableMoves: BuildLearnableMove[];
  presets: BuildPreset[];
}

export interface CalculatedStats {
  hp: number;
  atk: number;
  def: number;
  spA: number;
  spD: number;
  spe: number;
}

export interface ValidateBuildRequest {
  generation: number;
  formatCode: string;
  pokemonId: number;
  level: number;
  abilitySlug?: string | null;
  itemSlug?: string | null;
  nature?: string | null;
  moves: string[];
  statsConfig: BuildStatsConfig;
}

export interface ValidateBuildResponse {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  calculatedStats: CalculatedStats;
}

export interface TeamMemberConfig {
  id?: number;
  slotIndex: number;
  pokemonId: number;
  speciesId: number;
  displayName: string;
  artworkUrl?: string | null;
  types: string[];
  nickname?: string | null;
  level: number;
  abilitySlug?: string | null;
  itemSlug?: string | null;
  nature?: string | null;
  moves: string[];
  statsConfig: BuildStatsConfig;
}

export interface TeamData {
  id: number;
  name: string;
  generation: number;
  formatCode: string;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  members: TeamMemberConfig[];
}

export interface SaveTeamPayload {
  name: string;
  generation: number;
  formatCode: string;
  notes?: string | null;
  members: Array<{
    slotIndex: number;
    pokemonId: number;
    nickname?: string | null;
    level: number;
    abilitySlug?: string | null;
    itemSlug?: string | null;
    nature?: string | null;
    moves: string[];
    statsConfig: BuildStatsConfig;
  }>;
}
