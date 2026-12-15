// Centralized PokémonLife API Service

export interface PokemonVariety {
  id: number;
  name: string;
  pokedexNumber: string;
  isDefault: boolean;
  artworkUrl?: string;
  spriteFrontDefault?: string;
  types: string[];
  isMega: boolean;
  isBattleOnly: boolean;
  formName: string;
}

export interface PokemonListItem {
  id: number;
  name: string;
  pokedexNumber: string;
  artworkUrl: string;
  spriteFrontDefault?: string;
  height: number;
  weight: number;
  types: string[];
  speciesId?: number;
  speciesName: string;
  genus?: string;
  isDefault?: boolean;
  basePokemonName?: string;
  formName?: string;
  isMega?: boolean;
  isBattleOnly?: boolean;
}

export interface PokemonListResponse {
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  data: PokemonListItem[];
}

export interface PokemonDetail {
  id: number;
  name: string;
  pokedexNumber: string;
  artworkUrl: string;
  artworkShinyUrl?: string;
  spriteFrontDefault?: string;
  cryUrl?: string;
  heightM: number;
  weightKg: number;
  types: string[];
  isDefault?: boolean;
  basePokemonName?: string;
  varieties?: PokemonVariety[];
  species?: {
    id: number;
    name: string;
    genus?: string;
    flavorText?: string;
    generationName?: string;
    captureRate?: number;
    baseHappiness?: number;
    growthRate?: string;
    isBaby?: boolean;
    isLegendary?: boolean;
    isMythical?: boolean;
  };
  baseStats: {
    hp: number;
    attack: number;
    defense: number;
    specialAttack: number;
    specialDefense: number;
    speed: number;
    total: number;
  };
  abilities: Array<{
    abilityId: number;
    name: string;
    isHidden: boolean;
    description?: string;
  }>;
  forms: Array<{
    id: number;
    name: string;
    isDefault: boolean;
    isMega: boolean;
    isBattleOnly: boolean;
    spriteUrl?: string;
  }>;
}

export interface EvolutionStep {
  fromSpeciesId: number;
  fromPokemonName: string;
  fromArtwork: string;
  toSpeciesId: number;
  toPokemonName: string;
  toArtwork: string;
  trigger: string;
  minLevel?: number;
  itemName?: string;
  heldItemName?: string;
  timeOfDay?: string;
  knownMoveName?: string;
  location?: string;
}

export interface EvolutionResponse {
  evolutionChainId: number;
  evolutions: EvolutionStep[];
}

export interface LearnableMove {
  moveId: number;
  moveName: string;
  power?: number;
  accuracy?: number;
  pp?: number;
  category: string;
  type: string;
  effect?: string;
  learningMethod: string;
  requiredLevel: number;
  versionGroup: string;
}

export interface MovesResponse {
  pokemonId: number;
  selectedVersionGroup: string;
  availableVersionGroups: string[];
  totalMoves: number;
  moves: LearnableMove[];
}

const API_BASE = '/api';

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let errorDetail = `HTTP ${res.status}: ${res.statusText}`;
    try {
      const json = await res.json();
      if (json && json.message) {
        errorDetail = json.message;
      }
    } catch {}
    throw new Error(errorDetail);
  }
  return res.json() as Promise<T>;
}

export const pokemonApi = {
  async getPokemonList(params?: {
    search?: string;
    type?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PokemonListResponse> {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.type && params.type !== 'All') q.set('type', params.type);
    if (params?.page) q.set('page', params.page.toString());
    if (params?.pageSize) q.set('pageSize', params.pageSize.toString());

    const res = await fetch(`${API_BASE}/pokemon?${q.toString()}`);
    return handleResponse<PokemonListResponse>(res);
  },

  async getPokemonById(id: number): Promise<PokemonDetail> {
    const res = await fetch(`${API_BASE}/pokemon/${id}`);
    return handleResponse<PokemonDetail>(res);
  },

  async getPokemonEvolution(id: number): Promise<EvolutionResponse> {
    const res = await fetch(`${API_BASE}/pokemon/${id}/evolution`);
    return handleResponse<EvolutionResponse>(res);
  },

  async getPokemonMoves(id: number, params?: {
    versionGroup?: string;
    type?: string;
    category?: string;
    method?: string;
    search?: string;
  }): Promise<MovesResponse> {
    const q = new URLSearchParams();
    if (params?.versionGroup && params.versionGroup !== 'All') q.set('versionGroup', params.versionGroup);
    if (params?.type && params.type !== 'All') q.set('type', params.type);
    if (params?.category && params.category !== 'All') q.set('category', params.category);
    if (params?.method && params.method !== 'All') q.set('method', params.method);
    if (params?.search) q.set('search', params.search);

    const res = await fetch(`${API_BASE}/pokemon/${id}/moves?${q.toString()}`);
    return handleResponse<MovesResponse>(res);
  },

  async getTypes(): Promise<string[]> {
    const res = await fetch(`${API_BASE}/types`);
    return handleResponse<string[]>(res);
  },

  async getNatures(): Promise<any[]> {
    const res = await fetch(`${API_BASE}/natures`);
    return handleResponse<any[]>(res);
  },

  async getItems(search?: string): Promise<any[]> {
    const q = search ? `?search=${encodeURIComponent(search)}` : '';
    const res = await fetch(`${API_BASE}/items${q}`);
    return handleResponse<any[]>(res);
  }
};
