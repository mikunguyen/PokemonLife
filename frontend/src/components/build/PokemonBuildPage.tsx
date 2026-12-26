import React, { useState, useEffect, useCallback, useMemo } from 'react';
import type { User } from '../../types/auth';
import type {
  BuildGenerationMeta,
  BuildPokemonListItem,
  BuildPokemonDetail,
  BuildPreset,
  BuildStatsConfig,
  TeamMemberConfig,
  ValidateBuildResponse
} from '../../types/build';
import {
  buildApi,
  getBuildErrorMessage,
  calculateLocalStats,
  computeGen12HpDv
} from '../../services/buildApi';
import { TeamBuilderPanel } from './TeamBuilderPanel';

interface PokemonBuildPageProps {
  currentUser: User | null;
  selectedGenNum: number;
  selectedFormat: string;
  onSelectFormat: (fmt: string) => void;
  onSwitchGenAndFormat: (genNum: number, fmt: string) => void;
}

type BuildStudioTab = 'sets' | 'editor' | 'team';
type MoveSortKey = 'name' | 'power' | 'accuracy' | 'pp';

function defaultStatsConfig(gen: number): BuildStatsConfig {
  if (gen <= 2) {
    return {
      mode: 'dv-statexp',
      level: 100,
      dvs: { hp: 15, atk: 15, def: 15, spc: 15, spe: 15 },
      statExp: { hp: 65535, atk: 65535, def: 65535, spc: 65535, spe: 65535 }
    };
  }
  return {
    mode: 'iv-ev',
    level: 100,
    ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }
  };
}

function getTierClass(tier: string): string {
  const t = (tier || '').toUpperCase();
  if (t.includes('UBER')) return 'pb-tier-pill pb-tier-ubers';
  if (t === 'OU') return 'pb-tier-pill pb-tier-ou';
  if (t === 'UU') return 'pb-tier-pill pb-tier-uu';
  if (t === 'RU') return 'pb-tier-pill pb-tier-ru';
  if (t === 'NU') return 'pb-tier-pill pb-tier-nu';
  if (t === 'PU') return 'pb-tier-pill pb-tier-pu';
  return 'pb-tier-pill pb-tier-default';
}

// PokémonDB-inspired stat color scale
function getStatBarColor(baseVal: number): string {
  if (baseVal < 50) return '#EF4444';
  if (baseVal < 70) return '#F97316';
  if (baseVal < 90) return '#EAB308';
  if (baseVal < 110) return '#84CC16';
  if (baseVal < 130) return '#22C55E';
  return '#06B6D4';
}

function formatSpreadSummary(gen: number, cfg?: BuildStatsConfig): string {
  if (!cfg) return 'Default';
  if (gen <= 2) {
    const dvs = cfg.dvs || {};
    return `DVs ${dvs.atk ?? 15}/${dvs.def ?? 15}/${dvs.spc ?? 15}/${dvs.spe ?? 15} • Stat Exp Max`;
  }
  const evs = cfg.evs || {};
  const parts: string[] = [];
  if (evs.hp) parts.push(`${evs.hp} HP`);
  if (evs.atk) parts.push(`${evs.atk} Atk`);
  if (evs.def) parts.push(`${evs.def} Def`);
  if (evs.spa) parts.push(`${evs.spa} SpA`);
  if (evs.spd) parts.push(`${evs.spd} SpD`);
  if (evs.spe) parts.push(`${evs.spe} Spe`);
  return parts.length > 0 ? parts.join(' / ') : '0 EVs';
}

function getMoveCatClass(cat: string): string {
  const c = (cat || '').toLowerCase();
  if (c === 'physical') return 'pb-cat-pill pb-cat-physical';
  if (c === 'special') return 'pb-cat-pill pb-cat-special';
  return 'pb-cat-pill pb-cat-status';
}

export const PokemonBuildPage: React.FC<PokemonBuildPageProps> = ({
  currentUser,
  selectedGenNum,
  selectedFormat,
  onSelectFormat,
  onSwitchGenAndFormat
}) => {
  const [meta, setMeta] = useState<BuildGenerationMeta | null>(null);
  const [pokemonList, setPokemonList] = useState<BuildPokemonListItem[]>([]);
  const [selectedPokemonId, setSelectedPokemonId] = useState<number>(6);
  const [pokemonDetail, setPokemonDetail] = useState<BuildPokemonDetail | null>(null);

  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Studio view tab (Smogon Sets / Custom Builder / Team Builder)
  const [studioTab, setStudioTab] = useState<BuildStudioTab>('sets');

  // Pokemon search & filters
  const [pokeSearch, setPokeSearch] = useState('');
  const [pokeTypeFilter, setPokeTypeFilter] = useState('All');
  const [pokeTierFilter, setPokeTierFilter] = useState('All');

  // Interactive Build Editor state
  const [editingSlotIdx, setEditingSlotIdx] = useState<number | null>(null);
  const [nickname, setNickname] = useState('');
  const [level, setLevel] = useState(100);
  const [abilitySlug, setAbilitySlug] = useState<string>('');
  const [itemSlug, setItemSlug] = useState<string>('');
  const [nature, setNature] = useState<string>('Serious');
  const [selectedMoves, setSelectedMoves] = useState<string[]>([]);
  const [moveSearch, setMoveSearch] = useState('');
  const [moveTypeFilter, setMoveTypeFilter] = useState('All');
  const [moveCatFilter, setMoveCatFilter] = useState('All');
  const [moveSortKey, setMoveSortKey] = useState<MoveSortKey>('power');
  const [moveSortDesc, setMoveSortDesc] = useState(true);
  const [statsConfig, setStatsConfig] = useState<BuildStatsConfig>(() => defaultStatsConfig(selectedGenNum));
  const [validationResult, setValidationResult] = useState<ValidateBuildResponse | null>(null);
  const [validating, setValidating] = useState(false);

  // Team Builder state
  const [teamMembers, setTeamMembers] = useState<TeamMemberConfig[]>([]);
  const [editingTeamId, setEditingTeamId] = useState<number | null>(null);
  const [teamName, setTeamName] = useState(`My Gen ${selectedGenNum} Team`);
  const [teamNotes, setTeamNotes] = useState('');
  const [teamMsg, setTeamMsg] = useState<string | null>(null);

  // Fast lookup maps
  const moveLookup = useMemo(() => new Map((meta?.moves || []).map(m => [m.moveSlug, m])), [meta?.moves]);
  const itemLookup = useMemo(() => new Map((meta?.items || []).map(i => [i.itemSlug, i])), [meta?.items]);
  const abilityLookup = useMemo(() => new Map((meta?.abilities || []).map(a => [a.abilitySlug, a])), [meta?.abilities]);

  // Load Generation Metadata + Full Pokemon List when selectedGenNum changes
  useEffect(() => {
    let active = true;
    async function loadGenData() {
      setLoadingMeta(true);
      setError(null);
      setValidationResult(null);
      setAbilitySlug('');
      setItemSlug('');
      setNature(selectedGenNum >= 3 ? 'Serious' : '');
      setSelectedMoves([]);
      setStatsConfig(defaultStatsConfig(selectedGenNum));
      setTeamMembers([]);
      setEditingTeamId(null);
      setEditingSlotIdx(null);
      setTeamName(`My Gen ${selectedGenNum} Team`);

      try {
        const [metaRes, listRes] = await Promise.all([
          buildApi.getMeta(selectedGenNum),
          buildApi.getPokemonList(selectedGenNum)
        ]);
        if (!active) return;

        setMeta(metaRes);
        setPokemonList(listRes);

        if (!metaRes.formats.some(f => f.code === selectedFormat)) {
          const defFmt = metaRes.formats.find(f => f.isDefault)?.code || metaRes.formats[0]?.code || `gen${selectedGenNum}ou`;
          onSelectFormat(defFmt);
        }

        if (!listRes.some(p => p.pokemonId === selectedPokemonId)) {
          setSelectedPokemonId(listRes[0]?.pokemonId || 1);
        }
      } catch (err: unknown) {
        if (active) setError(getBuildErrorMessage(err, 'Không thể tải dữ liệu Pokémon Build.'));
      } finally {
        if (active) setLoadingMeta(false);
      }
    }
    void loadGenData();
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGenNum]);

  const applyPresetToEditor = useCallback((preset: BuildPreset, detail: BuildPokemonDetail) => {
    setEditingSlotIdx(null);
    setNickname('');
    setLevel(preset.statsConfig?.level || 100);
    setSelectedMoves(preset.moves.slice(0, 4));
    setValidationResult(null);

    if (selectedGenNum >= 3) {
      setAbilitySlug(preset.abilitySlug || detail.abilities[0]?.abilitySlug || '');
      setNature(preset.nature || 'Serious');
    } else {
      setAbilitySlug('');
      setNature('');
    }

    if (selectedGenNum >= 2) {
      setItemSlug(preset.itemSlug || '');
    } else {
      setItemSlug('');
    }

    setStatsConfig(preset.statsConfig || defaultStatsConfig(selectedGenNum));
  }, [selectedGenNum]);

  // Load selected Pokémon detail
  useEffect(() => {
    if (!selectedPokemonId || !meta) return;
    let active = true;
    async function loadDetail() {
      setLoadingDetail(true);
      setValidationResult(null);
      try {
        const det = await buildApi.getPokemonDetail(selectedPokemonId, selectedGenNum, selectedFormat);
        if (!active) return;
        setPokemonDetail(det);

        if (editingSlotIdx === null) {
          if (det.presets.length > 0) {
            const bestPreset = det.presets.find(p => p.formatCode === selectedFormat) || det.presets[0];
            applyPresetToEditor(bestPreset, det);
          } else {
            setLevel(100);
            setAbilitySlug(selectedGenNum >= 3 ? (det.abilities[0]?.abilitySlug || '') : '');
            setItemSlug(selectedGenNum >= 2 ? 'leftovers' : '');
            setNature(selectedGenNum >= 3 ? 'Serious' : '');
            setSelectedMoves(det.learnableMoves.slice(0, 4).map(m => m.moveSlug));
            setStatsConfig(defaultStatsConfig(selectedGenNum));
          }
        }
      } catch (err: unknown) {
        if (active) setError(getBuildErrorMessage(err));
      } finally {
        if (active) setLoadingDetail(false);
      }
    }
    void loadDetail();
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPokemonId, selectedGenNum, selectedFormat, meta]);

  const filteredPokemon = useMemo(() => {
    const s = pokeSearch.trim().toLowerCase();
    return pokemonList.filter(p => {
      const matchSearch = !s || p.displayName.toLowerCase().includes(s) || p.pokedexNumber.includes(s) || String(p.speciesId) === s;
      const matchType = pokeTypeFilter === 'All' || p.types.some(t => t.toLowerCase() === pokeTypeFilter.toLowerCase());
      const matchTier = pokeTierFilter === 'All' || p.tier.toUpperCase() === pokeTierFilter.toUpperCase();
      return matchSearch && matchType && matchTier;
    });
  }, [pokemonList, pokeSearch, pokeTypeFilter, pokeTierFilter]);

  const filteredLearnableMoves = useMemo(() => {
    if (!pokemonDetail) return [];
    const s = moveSearch.trim().toLowerCase();
    const filtered = pokemonDetail.learnableMoves.filter(m => {
      const matchText = !s || m.name.toLowerCase().includes(s) || m.type.toLowerCase().includes(s) || m.category.toLowerCase().includes(s) || m.description.toLowerCase().includes(s);
      const matchType = moveTypeFilter === 'All' || m.type.toLowerCase() === moveTypeFilter.toLowerCase();
      const matchCat = moveCatFilter === 'All' || m.category.toLowerCase() === moveCatFilter.toLowerCase();
      return matchText && matchType && matchCat;
    });
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (moveSortKey === 'name') cmp = a.name.localeCompare(b.name);
      else if (moveSortKey === 'power') cmp = (a.power ?? 0) - (b.power ?? 0);
      else if (moveSortKey === 'accuracy') cmp = (a.accuracy ?? 0) - (b.accuracy ?? 0);
      else if (moveSortKey === 'pp') cmp = a.pp - b.pp;
      return moveSortDesc ? -cmp : cmp;
    });
  }, [pokemonDetail, moveSearch, moveTypeFilter, moveCatFilter, moveSortKey, moveSortDesc]);

  const localStats = useMemo(() => {
    if (!pokemonDetail || !meta) return null;
    return calculateLocalStats(selectedGenNum, pokemonDetail, { ...statsConfig, level }, nature, meta.natures);
  }, [pokemonDetail, meta, selectedGenNum, statsConfig, level, nature]);

  const evTotal = useMemo(() => {
    if (selectedGenNum < 3) return 0;
    const evs = statsConfig.evs || {};
    return (evs.hp ?? 0) + (evs.atk ?? 0) + (evs.def ?? 0) + (evs.spa ?? 0) + (evs.spd ?? 0) + (evs.spe ?? 0);
  }, [selectedGenNum, statsConfig]);

  const baseStatTotal = useMemo(() => {
    if (!pokemonDetail) return 0;
    if (selectedGenNum === 1) {
      return pokemonDetail.baseHp + pokemonDetail.baseAtk + pokemonDetail.baseDef + pokemonDetail.baseSpA + pokemonDetail.baseSpe;
    }
    return pokemonDetail.baseHp + pokemonDetail.baseAtk + pokemonDetail.baseDef + pokemonDetail.baseSpA + pokemonDetail.baseSpD + pokemonDetail.baseSpe;
  }, [pokemonDetail, selectedGenNum]);

  const activeNatureInfo = useMemo(
    () => (meta?.natures || []).find(n => n.name.toLowerCase() === nature.toLowerCase()),
    [meta?.natures, nature]
  );

  const handleToggleMoveSort = (key: MoveSortKey) => {
    if (moveSortKey === key) setMoveSortDesc(prev => !prev);
    else {
      setMoveSortKey(key);
      setMoveSortDesc(key !== 'name');
    }
  };

  const handleToggleMove = (slug: string) => {
    setValidationResult(null);
    if (selectedMoves.includes(slug)) {
      setSelectedMoves(prev => prev.filter(m => m !== slug));
    } else if (selectedMoves.length < 4) {
      setSelectedMoves(prev => [...prev, slug]);
    }
  };

  const handleServerValidate = async () => {
    if (!pokemonDetail) return;
    setValidating(true);
    try {
      const res = await buildApi.validateBuild({
        generation: selectedGenNum,
        formatCode: selectedFormat,
        pokemonId: pokemonDetail.pokemonId,
        level,
        abilitySlug: selectedGenNum >= 3 ? (abilitySlug || null) : null,
        itemSlug: selectedGenNum >= 2 ? (itemSlug || null) : null,
        nature: selectedGenNum >= 3 ? (nature || null) : null,
        moves: selectedMoves,
        statsConfig: { ...statsConfig, level }
      });
      setValidationResult(res);
    } catch (err: unknown) {
      setValidationResult({
        isValid: false,
        errors: [getBuildErrorMessage(err)],
        warnings: [],
        calculatedStats: { hp: 0, atk: 0, def: 0, spA: 0, spD: 0, spe: 0 }
      });
    } finally {
      setValidating(false);
    }
  };

  const showToast = (msg: string) => {
    setTeamMsg(msg);
    setTimeout(() => setTeamMsg(null), 3200);
  };

  const handleAddPresetDirectlyToTeam = (preset: BuildPreset, detail: BuildPokemonDetail) => {
    if (teamMembers.length >= 6) {
      showToast('⚠️ Đội hình đã đạt tối đa 6 Pokémon.');
      return;
    }
    const memberPayload: TeamMemberConfig = {
      slotIndex: teamMembers.length + 1,
      pokemonId: detail.pokemonId,
      speciesId: detail.speciesId,
      displayName: detail.displayName,
      artworkUrl: detail.artworkUrl,
      types: detail.types,
      nickname: null,
      level: preset.statsConfig?.level || 100,
      abilitySlug: selectedGenNum >= 3 ? (preset.abilitySlug || detail.abilities[0]?.abilitySlug || null) : null,
      itemSlug: selectedGenNum >= 2 ? (preset.itemSlug || null) : null,
      nature: selectedGenNum >= 3 ? (preset.nature || 'Serious') : null,
      moves: preset.moves.slice(0, 4),
      statsConfig: preset.statsConfig || defaultStatsConfig(selectedGenNum)
    };
    setTeamMembers(prev => [...prev, memberPayload]);
    showToast(`✓ Đã thêm ${detail.displayName} (${preset.setName}) vào Slot #${memberPayload.slotIndex}.`);
  };

  const handleAddOrUpdateTeamSlot = () => {
    if (!pokemonDetail) return;
    if (selectedMoves.length === 0) {
      showToast('⚠️ Vui lòng chọn ít nhất 1 chiêu thức trước khi thêm vào Team.');
      return;
    }

    const memberPayload: TeamMemberConfig = {
      slotIndex: editingSlotIdx !== null ? editingSlotIdx + 1 : teamMembers.length + 1,
      pokemonId: pokemonDetail.pokemonId,
      speciesId: pokemonDetail.speciesId,
      displayName: pokemonDetail.displayName,
      artworkUrl: pokemonDetail.artworkUrl,
      types: pokemonDetail.types,
      nickname: nickname.trim() || null,
      level,
      abilitySlug: selectedGenNum >= 3 ? (abilitySlug || null) : null,
      itemSlug: selectedGenNum >= 2 ? (itemSlug || null) : null,
      nature: selectedGenNum >= 3 ? (nature || null) : null,
      moves: selectedMoves.slice(0, 4),
      statsConfig: { ...statsConfig, level }
    };

    if (editingSlotIdx !== null) {
      setTeamMembers(prev => prev.map((m, i) => (i === editingSlotIdx ? memberPayload : m)));
      setEditingSlotIdx(null);
      showToast(`✓ Đã cập nhật ${pokemonDetail.displayName} tại Slot #${memberPayload.slotIndex}.`);
    } else {
      if (teamMembers.length >= 6) {
        showToast('⚠️ Đội hình đã đạt tối đa 6 Pokémon.');
        return;
      }
      setTeamMembers(prev => [...prev, memberPayload]);
      showToast(`✓ Đã thêm ${pokemonDetail.displayName} vào Slot #${memberPayload.slotIndex}.`);
    }
  };

  const handleEditSlotFromTeam = (slotIdx: number, member: TeamMemberConfig) => {
    setEditingSlotIdx(slotIdx);
    setSelectedPokemonId(member.pokemonId);
    setNickname(member.nickname || '');
    setLevel(member.level || 100);
    setAbilitySlug(member.abilitySlug || '');
    setItemSlug(member.itemSlug || '');
    setNature(member.nature || (selectedGenNum >= 3 ? 'Serious' : ''));
    setSelectedMoves(member.moves);
    setStatsConfig(member.statsConfig || defaultStatsConfig(selectedGenNum));
    setStudioTab('editor');
  };

  const setEvValue = (key: string, nextVal: number) => {
    const clamped = Math.max(0, Math.min(255, nextVal));
    setStatsConfig(prev => ({ ...prev, evs: { ...(prev.evs || {}), [key]: clamped } }));
  };

  if (loadingMeta && !meta) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem 1.5rem', color: 'var(--text-secondary)' }}>
        <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⏳</div>
        <div style={{ fontWeight: 700 }}>Đang nạp dữ liệu chiến đấu Generation {selectedGenNum}...</div>
      </div>
    );
  }

  if (error && !meta) {
    return (
      <div className="poke-card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--weakness-text)' }}>
        ⚠️ {error}
      </div>
    );
  }

  if (!meta) return null;

  const dvAtk = statsConfig.dvs?.atk ?? 15;
  const dvDef = statsConfig.dvs?.def ?? 15;
  const dvSpc = statsConfig.dvs?.spc ?? 15;
  const dvSpe = statsConfig.dvs?.spe ?? 15;
  const computedHpDv = computeGen12HpDv(dvAtk, dvDef, dvSpe, dvSpc);
  const allTypesList = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', ...(selectedGenNum >= 2 ? ['Dark', 'Steel'] : [])];

  const heroStatRows = pokemonDetail
    ? selectedGenNum === 1
      ? [
          { label: 'HP', base: pokemonDetail.baseHp },
          { label: 'Attack', base: pokemonDetail.baseAtk },
          { label: 'Defense', base: pokemonDetail.baseDef },
          { label: 'Special', base: pokemonDetail.baseSpA },
          { label: 'Speed', base: pokemonDetail.baseSpe }
        ]
      : [
          { label: 'HP', base: pokemonDetail.baseHp },
          { label: 'Attack', base: pokemonDetail.baseAtk },
          { label: 'Defense', base: pokemonDetail.baseDef },
          { label: 'Sp. Atk', base: pokemonDetail.baseSpA },
          { label: 'Sp. Def', base: pokemonDetail.baseSpD },
          { label: 'Speed', base: pokemonDetail.baseSpe }
        ]
    : [];

  return (
    <div className="pb-shell">
      {/* 1. COMPACT TOP BAR: FORMAT SELECTOR + MECHANICS CHIPS + 6-SLOT TEAM DOCK */}
      <div className="pb-top-bar">
        <div className="pb-top-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-main)', marginRight: '0.25rem' }}>
              {meta.mechanics.name}:
            </span>
            {meta.formats.map(f => (
              <button
                key={f.code}
                type="button"
                className={`poke-format-pill ${selectedFormat === f.code ? 'active' : ''}`}
                onClick={() => onSelectFormat(f.code)}
              >
                {f.name}
              </button>
            ))}
          </div>

          <div className="pb-mech-chips">
            <span className="pb-mech-chip" title="Quy tắc Physical/Special">
              {meta.mechanics.physicalSpecialRule}
            </span>
            <span className="pb-mech-chip">
              {meta.mechanics.statSystem === 'dv-statexp' ? 'DVs + Stat Exp' : 'IVs + EVs (510)'}
            </span>
            <span className={`pb-mech-chip ${meta.mechanics.hasAbilities ? 'on' : 'off'}`}>
              {meta.mechanics.hasAbilities ? `Abilities (${meta.abilities.length})` : 'No Abilities'}
            </span>
            <span className={`pb-mech-chip ${meta.mechanics.hasHeldItems ? 'on' : 'off'}`}>
              {meta.mechanics.hasHeldItems ? `Items (${meta.items.length})` : 'No Items'}
            </span>
            <span className={`pb-mech-chip ${meta.mechanics.hasNatures ? 'on' : 'off'}`}>
              {meta.mechanics.hasNatures ? `Natures (${meta.natures.length})` : 'No Natures'}
            </span>
          </div>
        </div>

        {/* Always-visible 6-slot Team Dock (Showdown style) */}
        <div className="pb-team-dock">
          {Array.from({ length: 6 }, (_, idx) => {
            const member = teamMembers[idx];
            if (!member) {
              return (
                <button
                  key={`dock-empty-${idx}`}
                  type="button"
                  className="pb-dock-slot"
                  onClick={() => setStudioTab('editor')}
                  title={`Thêm Pokémon vào Slot #${idx + 1}`}
                >
                  <span style={{ fontWeight: 800, opacity: 0.65 }}>#{idx + 1}</span>
                  <span>Trống</span>
                </button>
              );
            }
            const isEditingThis = editingSlotIdx === idx;
            return (
              <button
                key={`dock-${member.pokemonId}-${idx}`}
                type="button"
                className={`pb-dock-slot filled ${isEditingThis ? 'active' : ''}`}
                onClick={() => handleEditSlotFromTeam(idx, member)}
                title={`Chỉnh sửa ${member.displayName} (Slot #${idx + 1})`}
              >
                <img
                  src={member.artworkUrl || `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${member.speciesId}.png`}
                  alt={member.displayName}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.76rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {member.nickname || member.displayName}
                  </div>
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {meta.mechanics.hasHeldItems && member.itemSlug
                      ? (itemLookup.get(member.itemSlug)?.name || member.itemSlug)
                      : `${member.moves.length} moves`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Global feedback toast */}
      {teamMsg && (
        <div style={{
          padding: '0.65rem 1rem',
          borderRadius: 'var(--radius-sm)',
          backgroundColor: teamMsg.startsWith('⚠️') ? 'var(--weakness-bg)' : 'var(--strength-bg)',
          border: `1px solid ${teamMsg.startsWith('⚠️') ? 'var(--weakness-border)' : 'var(--strength-border)'}`,
          fontSize: '0.84rem',
          fontWeight: 700,
          color: teamMsg.startsWith('⚠️') ? 'var(--weakness-text)' : 'var(--strength-text)'
        }}>
          {teamMsg}
        </div>
      )}

      {/* 2. MAIN 2-COLUMN SMOGON / POKÉMONDB WORKBENCH */}
      <div className="pb-workspace">
        {/* LEFT STICKY SIDEBAR: POKÉDEX SELECTOR */}
        <aside className="pb-sidebar">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: 'var(--text-main)' }}>
              Pokédex Gen {selectedGenNum}
            </h3>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
              {filteredPokemon.length} / {pokemonList.length}
            </span>
          </div>

          <input
            type="text"
            className="poke-input"
            style={{ width: '100%', padding: '0.45rem 0.7rem', borderRadius: '6px' }}
            placeholder="Tìm tên / #Dex (vd: Snorlax, #143)"
            value={pokeSearch}
            onChange={e => setPokeSearch(e.target.value)}
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
            <select
              className="poke-select"
              style={{ padding: '0.38rem 0.5rem', borderRadius: '6px', fontSize: '0.78rem' }}
              value={pokeTypeFilter}
              onChange={e => setPokeTypeFilter(e.target.value)}
            >
              <option value="All">Mọi hệ</option>
              {allTypesList.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <select
              className="poke-select"
              style={{ padding: '0.38rem 0.5rem', borderRadius: '6px', fontSize: '0.78rem' }}
              value={pokeTierFilter}
              onChange={e => setPokeTierFilter(e.target.value)}
            >
              <option value="All">Mọi Tier</option>
              {['UBERS', 'OU', 'UU', 'RU', 'NU', 'PU', 'UNRANKED'].map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div className="pb-dex-list">
            {filteredPokemon.map(p => {
              const isSelected = p.pokemonId === selectedPokemonId;
              const rowBst = selectedGenNum === 1
                ? p.baseHp + p.baseAtk + p.baseDef + p.baseSpA + p.baseSpe
                : p.baseHp + p.baseAtk + p.baseDef + p.baseSpA + p.baseSpD + p.baseSpe;
              return (
                <button
                  key={p.pokemonId}
                  type="button"
                  className={`pb-dex-row ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    setEditingSlotIdx(null);
                    setSelectedPokemonId(p.pokemonId);
                  }}
                >
                  <img
                    src={p.spriteUrl || p.artworkUrl || ''}
                    alt={p.displayName}
                    loading="lazy"
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                      <strong style={{ fontSize: '0.84rem', color: isSelected ? 'var(--accent-primary)' : 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        <span style={{ color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.74rem', marginRight: '4px' }}>{p.pokedexNumber}</span>
                        {p.displayName}
                      </strong>
                      <span className={getTierClass(p.tier)}>{p.tier}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '3px' }}>
                      <div style={{ display: 'flex', gap: '3px' }}>
                        {p.types.map(t => (
                          <span key={t} className={`poke-type-badge badge-${t.toLowerCase()}`} style={{ fontSize: '0.58rem', padding: '1px 5px' }}>
                            {t}
                          </span>
                        ))}
                      </div>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        BST {rowBst} {p.hasCompetitivePreset ? `• ★${p.presetCount}` : ''}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* RIGHT STUDIO WORKBENCH */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', minWidth: 0 }}>
          {loadingDetail || !pokemonDetail ? (
            <div className="poke-card" style={{ padding: '3.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
              ⏳ Đang tải hồ sơ chiến đấu...
            </div>
          ) : (
            <>
              {/* A. POKÉMONDB-INSPIRED HERO CARD + COLOR-CODED BASE STAT BARS */}
              <div className="pb-hero">
                <div className="pb-hero-grid">
                  <div className="pb-artwork-box">
                    <img
                      src={pokemonDetail.artworkUrl || pokemonDetail.spriteUrl || ''}
                      alt={pokemonDetail.displayName}
                    />
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                        {pokemonDetail.pokedexNumber}
                      </span>
                      <h2 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-main)' }}>
                        {pokemonDetail.displayName}
                      </h2>
                      <span className={getTierClass(pokemonDetail.tier)}>{pokemonDetail.tier}</span>
                    </div>

                    <div style={{ display: 'flex', gap: '5px', marginTop: '6px', flexWrap: 'wrap' }}>
                      {pokemonDetail.types.map(t => (
                        <span key={t} className={`poke-type-badge badge-${t.toLowerCase()}`}>{t}</span>
                      ))}
                    </div>

                    {meta.mechanics.hasAbilities && pokemonDetail.abilities.length > 0 && (
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '8px' }}>
                        <strong>Abilities:</strong>{' '}
                        {pokemonDetail.abilities.map((a, i) => (
                          <span key={a.abilitySlug} title={a.shortEffect}>
                            {i > 0 ? ' • ' : ''}
                            <strong style={{ color: 'var(--text-main)' }}>{a.name}</strong>
                          </span>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '10px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="poke-btn poke-btn-primary poke-btn-sm"
                        onClick={() => setStudioTab('editor')}
                      >
                        🛠️ Tùy chỉnh Build
                      </button>
                      <button
                        type="button"
                        className="poke-btn poke-btn-secondary poke-btn-sm"
                        onClick={handleAddOrUpdateTeamSlot}
                      >
                        {editingSlotIdx !== null ? `✓ Lưu vào Slot #${editingSlotIdx + 1}` : '+ Thêm nhanh vào Team'}
                      </button>
                    </div>
                  </div>

                  {/* Base Stat Bars (PokémonDB style) */}
                  <div className="pb-hero-stats" style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem' }}>
                    {heroStatRows.map(st => {
                      const pct = Math.min(100, Math.round((st.base / 180) * 100));
                      return (
                        <div key={st.label} className="pb-stat-bar-row">
                          <span style={{ color: 'var(--text-secondary)', fontWeight: 700 }}>{st.label}</span>
                          <strong style={{ textAlign: 'right', color: 'var(--text-main)' }}>{st.base}</strong>
                          <div className="pb-stat-track">
                            <div
                              className="pb-stat-fill"
                              style={{ width: `${pct}%`, backgroundColor: getStatBarColor(st.base) }}
                            />
                          </div>
                        </div>
                      );
                    })}
                    <div className="pb-stat-bar-row" style={{ borderTop: '1px dashed var(--border-color)', paddingTop: '3px', marginTop: '1px' }}>
                      <span style={{ color: 'var(--text-muted)', fontWeight: 800 }}>BST</span>
                      <strong style={{ textAlign: 'right', color: 'var(--accent-primary)' }}>{baseStatTotal}</strong>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        Gen {selectedGenNum} Base Stats ({selectedGenNum === 1 ? '5 chỉ số' : '6 chỉ số'})
                      </span>
                    </div>
                  </div>
                </div>

                {/* STUDIO VIEW SWITCHER */}
                <div className="pb-view-tabs">
                  <button
                    type="button"
                    className={`pb-view-tab ${studioTab === 'sets' ? 'active' : ''}`}
                    onClick={() => setStudioTab('sets')}
                  >
                    📚 Sets &amp; Strategy ({pokemonDetail.presets.length})
                  </button>
                  <button
                    type="button"
                    className={`pb-view-tab ${studioTab === 'editor' ? 'active' : ''}`}
                    onClick={() => setStudioTab('editor')}
                  >
                    🛠️ Build Editor {editingSlotIdx !== null ? `(Slot #${editingSlotIdx + 1})` : ''}
                  </button>
                  <button
                    type="button"
                    className={`pb-view-tab ${studioTab === 'team' ? 'active' : ''}`}
                    onClick={() => setStudioTab('team')}
                  >
                    🛡️ Team Builder ({teamMembers.length}/6)
                  </button>
                </div>
              </div>

              {/* TAB 1: SMOGON-STYLE STRATEGY SETS */}
              {studioTab === 'sets' && (
                <div className="poke-card" style={{ padding: '1.25rem', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: 'var(--text-main)' }}>
                      📚 Bộ Build Chiến Thuật — {pokemonDetail.displayName} (Gen {selectedGenNum})
                    </h3>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      {pokemonDetail.presets.length} bộ build khả dụng
                    </span>
                  </div>

                  {pokemonDetail.presets.map(preset => {
                    const isCompetitive = preset.buildSourceType === 'Competitive Analysis' || preset.buildSourceType === 'Recommended';
                    const abilName = preset.abilitySlug ? (abilityLookup.get(preset.abilitySlug)?.name || preset.abilitySlug) : null;
                    const itemName = preset.itemSlug ? (itemLookup.get(preset.itemSlug)?.name || preset.itemSlug) : null;
                    return (
                      <div key={preset.id} className="pb-set-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.98rem', color: 'var(--text-main)' }}>
                              {preset.setName}
                            </strong>
                            <span className={getTierClass(preset.formatCode.replace(`gen${selectedGenNum}`, ''))}>
                              {preset.formatCode.toUpperCase()}
                            </span>
                            <span
                              style={{
                                fontSize: '0.66rem',
                                fontWeight: 800,
                                padding: '2px 7px',
                                borderRadius: '999px',
                                backgroundColor: isCompetitive ? 'var(--badge-confirmed-bg)' : 'var(--badge-pending-bg)',
                                color: isCompetitive ? 'var(--badge-confirmed-text)' : 'var(--badge-pending-text)'
                              }}
                            >
                              {preset.buildSourceType}
                            </span>
                            <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                              {preset.role}
                            </span>
                          </div>

                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <button
                              type="button"
                              className="poke-btn poke-btn-secondary poke-btn-sm"
                              onClick={() => handleAddPresetDirectlyToTeam(preset, pokemonDetail)}
                            >
                              + Thêm vào Team
                            </button>
                            <button
                              type="button"
                              className="poke-btn poke-btn-primary poke-btn-sm"
                              onClick={() => {
                                applyPresetToEditor(preset, pokemonDetail);
                                setStudioTab('editor');
                              }}
                            >
                              Chỉnh sửa Set →
                            </button>
                          </div>
                        </div>

                        {/* Smogon-style Structured Spec Box */}
                        <div className="pb-set-spec-grid">
                          <div className="pb-move-chip-list">
                            {preset.moves.slice(0, 4).map((mSlug, i) => {
                              const mv = moveLookup.get(mSlug) || pokemonDetail.learnableMoves.find(m => m.moveSlug === mSlug);
                              return (
                                <div key={`${mSlug}-${i}`} className="pb-move-chip">
                                  <span>{mv?.name || mSlug}</span>
                                  {mv && (
                                    <span className={`poke-type-badge badge-${mv.type === '???' ? 'normal' : mv.type.toLowerCase()}`} style={{ fontSize: '0.58rem', padding: '1px 5px' }}>
                                      {mv.type}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '0.32rem' }}>
                            {meta.mechanics.hasHeldItems && (
                              <div><span style={{ color: 'var(--text-muted)' }}>Item:</span> <strong>{itemName || 'None'}</strong></div>
                            )}
                            {meta.mechanics.hasAbilities && (
                              <div><span style={{ color: 'var(--text-muted)' }}>Ability:</span> <strong>{abilName || '—'}</strong></div>
                            )}
                            {meta.mechanics.hasNatures && (
                              <div><span style={{ color: 'var(--text-muted)' }}>Nature:</span> <strong>{preset.nature || 'Serious'}</strong></div>
                            )}
                            <div><span style={{ color: 'var(--text-muted)' }}>Spread:</span> <strong>{formatSpreadSummary(selectedGenNum, preset.statsConfig)}</strong></div>
                          </div>
                        </div>

                        {preset.tacticalNotes && (
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-main)', lineHeight: 1.5 }}>
                            {preset.tacticalNotes}
                          </div>
                        )}

                        {(preset.pros || preset.cons || preset.sourceAttribution) && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.74rem', color: 'var(--text-secondary)', borderTop: '1px dashed var(--border-color)', paddingTop: '0.45rem' }}>
                            {preset.pros && <span><strong style={{ color: 'var(--strength-text)' }}>✓ Ưu:</strong> {preset.pros}</span>}
                            {preset.cons && <span><strong style={{ color: 'var(--weakness-text)' }}>✕ Nhược:</strong> {preset.cons}</span>}
                            <span style={{ marginLeft: 'auto', color: 'var(--text-muted)' }}>Nguồn: {preset.sourceAttribution}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 2: INTERACTIVE CUSTOM BUILD EDITOR */}
              {studioTab === 'editor' && (
                <div className="poke-card" style={{ padding: '1.25rem', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: 'var(--text-main)' }}>
                      🛠️ Trình Chỉnh Sửa Build {editingSlotIdx !== null ? `(Đang sửa Slot #${editingSlotIdx + 1})` : `— ${pokemonDetail.displayName}`}
                    </h3>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="poke-btn poke-btn-secondary poke-btn-sm"
                        onClick={() => void handleServerValidate()}
                        disabled={validating}
                      >
                        {validating ? 'Đang kiểm...' : '✓ Kiểm tra hợp lệ'}
                      </button>
                      <button
                        type="button"
                        className="poke-btn poke-btn-primary poke-btn-sm"
                        onClick={handleAddOrUpdateTeamSlot}
                      >
                        {editingSlotIdx !== null ? `✓ Lưu Slot #${editingSlotIdx + 1}` : '+ Thêm vào Team'}
                      </button>
                    </div>
                  </div>

                  {validationResult && (
                    <div
                      style={{
                        padding: '0.75rem 1rem',
                        borderRadius: '8px',
                        backgroundColor: validationResult.isValid ? 'var(--strength-bg)' : 'var(--weakness-bg)',
                        border: `1px solid ${validationResult.isValid ? 'var(--strength-border)' : 'var(--weakness-border)'}`,
                        color: validationResult.isValid ? 'var(--strength-text)' : 'var(--weakness-text)',
                        fontSize: '0.84rem'
                      }}
                    >
                      <strong>{validationResult.isValid ? `✓ Build hợp lệ 100% theo luật Gen ${selectedGenNum}` : '✕ Build không hợp lệ:'}</strong>
                      {validationResult.errors.length > 0 && (
                        <ul style={{ margin: '4px 0 0', paddingLeft: '1.2rem' }}>
                          {validationResult.errors.map((e, i) => <li key={i}>{e}</li>)}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Attributes Row */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '0.75rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '3px' }}>
                        Nickname
                      </label>
                      <input
                        type="text"
                        className="poke-input"
                        style={{ width: '100%', padding: '0.42rem 0.65rem', borderRadius: '6px' }}
                        value={nickname}
                        onChange={e => setNickname(e.target.value)}
                        placeholder={pokemonDetail.displayName}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '3px' }}>
                        Level (1–100)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        className="poke-input"
                        style={{ width: '100%', padding: '0.42rem 0.65rem', borderRadius: '6px' }}
                        value={level}
                        onChange={e => setLevel(Math.max(1, Math.min(100, Number(e.target.value) || 100)))}
                      />
                    </div>

                    {meta.mechanics.hasHeldItems && (
                      <div>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '3px' }}>
                          Held Item (Gen {selectedGenNum})
                        </label>
                        <select
                          className="poke-select"
                          style={{ width: '100%', padding: '0.42rem 0.65rem', borderRadius: '6px' }}
                          value={itemSlug}
                          onChange={e => setItemSlug(e.target.value)}
                        >
                          <option value="">-- Không trang bị --</option>
                          {meta.items.map(it => (
                            <option key={it.itemSlug} value={it.itemSlug} title={it.description}>
                              {it.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {meta.mechanics.hasAbilities && (
                      <div>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '3px' }}>
                          Ability (Gen {selectedGenNum})
                        </label>
                        <select
                          className="poke-select"
                          style={{ width: '100%', padding: '0.42rem 0.65rem', borderRadius: '6px' }}
                          value={abilitySlug}
                          onChange={e => setAbilitySlug(e.target.value)}
                        >
                          {pokemonDetail.abilities.map(ab => (
                            <option key={ab.abilitySlug} value={ab.abilitySlug}>{ab.name}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {meta.mechanics.hasNatures && (
                      <div>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '3px' }}>
                          Nature (Gen {selectedGenNum})
                        </label>
                        <select
                          className="poke-select"
                          style={{ width: '100%', padding: '0.42rem 0.65rem', borderRadius: '6px' }}
                          value={nature}
                          onChange={e => setNature(e.target.value)}
                        >
                          {meta.natures.map(n => (
                            <option key={n.name} value={n.name}>
                              {n.displayName} {n.increasedStat && n.decreasedStat ? `(+${n.increasedStat}, -${n.decreasedStat})` : '(Neutral)'}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Quick Item / Ability Effect Box */}
                  {((meta.mechanics.hasAbilities && abilitySlug) || (meta.mechanics.hasHeldItems && itemSlug)) && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', backgroundColor: 'var(--well-bg)', padding: '0.55rem 0.8rem', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                      {meta.mechanics.hasAbilities && abilitySlug && (
                        <div><strong>Ability:</strong> {pokemonDetail.abilities.find(a => a.abilitySlug === abilitySlug)?.shortEffect || ''}</div>
                      )}
                      {meta.mechanics.hasHeldItems && itemSlug && (
                        <div><strong>Item:</strong> {itemLookup.get(itemSlug)?.description || ''}</div>
                      )}
                    </div>
                  )}

                  {/* STAT CONFIGURATOR WITH SLIDERS & LIVE BARS */}
                  <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.9rem' }}>
                    {selectedGenNum <= 2 ? (
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <strong style={{ fontSize: '0.86rem', color: 'var(--text-main)' }}>
                            📊 DVs (0–15) &amp; Stat Experience (0–65535) — Gen {selectedGenNum}
                          </strong>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                              HP DV tự tính: <strong>{computedHpDv}</strong>
                            </span>
                            <button
                              type="button"
                              className="pb-mini-btn"
                              onClick={() => setStatsConfig(prev => ({ ...prev, statExp: { hp: 65535, atk: 65535, def: 65535, spc: 65535, spe: 65535 } }))}
                            >
                              Max Stat Exp
                            </button>
                          </div>
                        </div>

                        <div style={{ overflowX: 'auto' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                            <thead>
                              <tr style={{ color: 'var(--text-secondary)', textAlign: 'left', borderBottom: '1px solid var(--border-color)' }}>
                                <th style={{ padding: '5px 6px' }}>Chỉ số</th>
                                <th style={{ padding: '5px 6px' }}>Base</th>
                                <th style={{ padding: '5px 6px' }}>DV (0–15)</th>
                                <th style={{ padding: '5px 6px' }}>Stat Exp (0–65535)</th>
                                <th style={{ padding: '5px 6px', textAlign: 'right' }}>Lv.{level}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {[
                                { key: 'hp', label: 'HP', base: pokemonDetail.baseHp, val: localStats?.hp, dvReadOnly: true },
                                { key: 'atk', label: 'Attack', base: pokemonDetail.baseAtk, val: localStats?.atk, dvReadOnly: false },
                                { key: 'def', label: 'Defense', base: pokemonDetail.baseDef, val: localStats?.def, dvReadOnly: false },
                                { key: 'spc', label: selectedGenNum === 1 ? 'Special' : `Special (${pokemonDetail.baseSpA}/${pokemonDetail.baseSpD})`, base: pokemonDetail.baseSpA, val: selectedGenNum === 1 ? localStats?.spA : undefined, dvReadOnly: false },
                                { key: 'spe', label: 'Speed', base: pokemonDetail.baseSpe, val: localStats?.spe, dvReadOnly: false }
                              ].map(row => (
                                <tr key={row.key} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                  <td style={{ padding: '6px', fontWeight: 700 }}>{row.label}</td>
                                  <td style={{ padding: '6px', color: 'var(--text-secondary)' }}>{row.base}</td>
                                  <td style={{ padding: '6px' }}>
                                    {row.dvReadOnly ? (
                                      <span style={{ fontWeight: 700, color: 'var(--text-muted)' }}>{computedHpDv}</span>
                                    ) : (
                                      <input
                                        type="number"
                                        min={0}
                                        max={15}
                                        className="poke-input"
                                        style={{ width: '58px', padding: '2px 6px', borderRadius: '4px' }}
                                        value={statsConfig.dvs?.[row.key] ?? 15}
                                        onChange={e => {
                                          const v = Math.max(0, Math.min(15, Number(e.target.value) || 0));
                                          setStatsConfig(prev => ({ ...prev, dvs: { ...(prev.dvs || {}), [row.key]: v } }));
                                        }}
                                      />
                                    )}
                                  </td>
                                  <td style={{ padding: '6px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                      <input
                                        type="range"
                                        min={0}
                                        max={65535}
                                        step={1024}
                                        className="pb-stat-slider"
                                        value={statsConfig.statExp?.[row.key] ?? 65535}
                                        onChange={e => {
                                          const v = Math.max(0, Math.min(65535, Number(e.target.value) || 0));
                                          setStatsConfig(prev => ({ ...prev, statExp: { ...(prev.statExp || {}), [row.key]: v } }));
                                        }}
                                      />
                                      <input
                                        type="number"
                                        min={0}
                                        max={65535}
                                        className="poke-input"
                                        style={{ width: '74px', padding: '2px 5px', borderRadius: '4px' }}
                                        value={statsConfig.statExp?.[row.key] ?? 65535}
                                        onChange={e => {
                                          const v = Math.max(0, Math.min(65535, Number(e.target.value) || 0));
                                          setStatsConfig(prev => ({ ...prev, statExp: { ...(prev.statExp || {}), [row.key]: v } }));
                                        }}
                                      />
                                    </div>
                                  </td>
                                  <td style={{ padding: '6px', textAlign: 'right', fontWeight: 800, color: 'var(--accent-primary)' }}>
                                    {row.key === 'spc' && selectedGenNum === 2 ? `${localStats?.spA} / ${localStats?.spD}` : row.val}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <strong style={{ fontSize: '0.86rem', color: 'var(--text-main)' }}>
                            📊 IVs (0–31) &amp; EVs (255/chỉ số • 510 tổng)
                          </strong>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <div className="pb-ev-bar">
                              <div
                                className="pb-ev-bar-fill"
                                style={{
                                  width: `${Math.min(100, Math.round((evTotal / 510) * 100))}%`,
                                  backgroundColor: evTotal > 510 ? '#EF4444' : evTotal === 510 ? '#10B981' : 'var(--accent-primary)'
                                }}
                              />
                            </div>
                            <span style={{ fontSize: '0.78rem', fontWeight: 800, color: evTotal > 510 ? 'var(--weakness-text)' : 'var(--text-main)' }}>
                              {evTotal} / 510 EVs
                            </span>
                            <button
                              type="button"
                              className="pb-mini-btn"
                              onClick={() => setStatsConfig(prev => ({ ...prev, evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }))}
                            >
                              Reset EV
                            </button>
                          </div>
                        </div>

                        <div style={{ overflowX: 'auto' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                            <thead>
                              <tr style={{ color: 'var(--text-secondary)', textAlign: 'left', borderBottom: '1px solid var(--border-color)' }}>
                                <th style={{ padding: '5px 6px' }}>Chỉ số</th>
                                <th style={{ padding: '5px 6px' }}>Base</th>
                                <th style={{ padding: '5px 6px' }}>IV</th>
                                <th style={{ padding: '5px 6px', minWidth: '180px' }}>EV (0–252/255)</th>
                                <th style={{ padding: '5px 6px', textAlign: 'right' }}>Lv.{level}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {[
                                { key: 'hp', label: 'HP', base: pokemonDetail.baseHp, val: localStats?.hp, natKey: '' },
                                { key: 'atk', label: 'Attack', base: pokemonDetail.baseAtk, val: localStats?.atk, natKey: 'atk' },
                                { key: 'def', label: 'Defense', base: pokemonDetail.baseDef, val: localStats?.def, natKey: 'def' },
                                { key: 'spa', label: 'Sp. Atk', base: pokemonDetail.baseSpA, val: localStats?.spA, natKey: 'spa' },
                                { key: 'spd', label: 'Sp. Def', base: pokemonDetail.baseSpD, val: localStats?.spD, natKey: 'spd' },
                                { key: 'spe', label: 'Speed', base: pokemonDetail.baseSpe, val: localStats?.spe, natKey: 'spe' }
                              ].map(row => {
                                const inc = activeNatureInfo?.increasedStat?.toLowerCase() === row.natKey && row.natKey !== '';
                                const dec = activeNatureInfo?.decreasedStat?.toLowerCase() === row.natKey && row.natKey !== '';
                                const curEv = statsConfig.evs?.[row.key] ?? 0;
                                return (
                                  <tr key={row.key} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                    <td style={{ padding: '6px', fontWeight: 700 }}>
                                      {row.label}
                                      {inc && <span style={{ color: '#10B981', marginLeft: '3px' }}>+</span>}
                                      {dec && <span style={{ color: '#EF4444', marginLeft: '3px' }}>−</span>}
                                    </td>
                                    <td style={{ padding: '6px', color: 'var(--text-secondary)' }}>{row.base}</td>
                                    <td style={{ padding: '6px' }}>
                                      <input
                                        type="number"
                                        min={0}
                                        max={31}
                                        className="poke-input"
                                        style={{ width: '54px', padding: '2px 5px', borderRadius: '4px' }}
                                        value={statsConfig.ivs?.[row.key] ?? 31}
                                        onChange={e => {
                                          const v = Math.max(0, Math.min(31, Number(e.target.value) || 0));
                                          setStatsConfig(prev => ({ ...prev, ivs: { ...(prev.ivs || {}), [row.key]: v } }));
                                        }}
                                      />
                                    </td>
                                    <td style={{ padding: '6px' }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                        <input
                                          type="range"
                                          min={0}
                                          max={252}
                                          step={4}
                                          className="pb-stat-slider"
                                          value={Math.min(252, curEv)}
                                          onChange={e => setEvValue(row.key, Number(e.target.value))}
                                        />
                                        <input
                                          type="number"
                                          min={0}
                                          max={255}
                                          step={4}
                                          className="poke-input"
                                          style={{ width: '58px', padding: '2px 5px', borderRadius: '4px' }}
                                          value={curEv}
                                          onChange={e => setEvValue(row.key, Number(e.target.value) || 0)}
                                        />
                                        <button type="button" className="pb-mini-btn" onClick={() => setEvValue(row.key, curEv === 252 ? 0 : 252)}>
                                          {curEv === 252 ? '0' : '252'}
                                        </button>
                                      </div>
                                    </td>
                                    <td style={{ padding: '6px', textAlign: 'right', fontWeight: 800, color: inc ? '#10B981' : dec ? '#EF4444' : 'var(--accent-primary)' }}>
                                      {row.val}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* MOVE SELECTOR (4 SLOTS + FILTERABLE, SORTABLE LEARNSET TABLE) */}
                  <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.9rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <strong style={{ fontSize: '0.86rem', color: 'var(--text-main)' }}>
                        ⚔️ Moveset ({selectedMoves.length}/4 đã chọn • {pokemonDetail.learnableMoves.length} chiêu hợp lệ)
                      </strong>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <input
                          type="text"
                          className="poke-input"
                          style={{ padding: '0.35rem 0.6rem', borderRadius: '6px', width: '190px', fontSize: '0.8rem' }}
                          placeholder="Tìm chiêu, hiệu ứng..."
                          value={moveSearch}
                          onChange={e => setMoveSearch(e.target.value)}
                        />
                        <select
                          className="poke-select"
                          style={{ padding: '0.35rem 0.5rem', borderRadius: '6px', fontSize: '0.78rem' }}
                          value={moveTypeFilter}
                          onChange={e => setMoveTypeFilter(e.target.value)}
                        >
                          <option value="All">Mọi hệ</option>
                          {allTypesList.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <select
                          className="poke-select"
                          style={{ padding: '0.35rem 0.5rem', borderRadius: '6px', fontSize: '0.78rem' }}
                          value={moveCatFilter}
                          onChange={e => setMoveCatFilter(e.target.value)}
                        >
                          <option value="All">Mọi loại</option>
                          <option value="Physical">Physical</option>
                          <option value="Special">Special</option>
                          <option value="Status">Status</option>
                        </select>
                      </div>
                    </div>

                    {/* Selected 4 Move Slots */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '0.45rem', marginBottom: '0.75rem' }}>
                      {[0, 1, 2, 3].map(idx => {
                        const slug = selectedMoves[idx];
                        const mv = slug ? pokemonDetail.learnableMoves.find(m => m.moveSlug === slug) : null;
                        return (
                          <div
                            key={idx}
                            style={{
                              padding: '0.48rem 0.65rem',
                              borderRadius: '6px',
                              border: mv ? '1px solid var(--accent-primary)' : '1px dashed var(--border-color)',
                              backgroundColor: mv ? 'var(--well-bg)' : 'transparent',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              fontSize: '0.8rem'
                            }}
                          >
                            {mv ? (
                              <>
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontWeight: 700, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {mv.name}
                                  </div>
                                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center', marginTop: '2px', fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                                    <span className={`poke-type-badge badge-${mv.type === '???' ? 'normal' : mv.type.toLowerCase()}`} style={{ fontSize: '0.58rem', padding: '1px 5px' }}>
                                      {mv.type}
                                    </span>
                                    <span>{mv.category}</span>
                                    {mv.power ? <span>• {mv.power} BP</span> : null}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleToggleMove(mv.moveSlug)}
                                  style={{ background: 'none', border: 'none', color: 'var(--weakness-text)', cursor: 'pointer', fontWeight: 800 }}
                                  title="Bỏ chiêu này"
                                >
                                  ✕
                                </button>
                              </>
                            ) : (
                              <span style={{ color: 'var(--text-muted)' }}>Slot {idx + 1} trống</span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Sortable Learnable Moves Table */}
                    <div style={{ maxHeight: '300px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '6px' }}>
                      <table className="pb-sticky-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.79rem', textAlign: 'left' }}>
                        <thead>
                          <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                            <th style={{ padding: '6px 8px', cursor: 'pointer' }} onClick={() => handleToggleMoveSort('name')}>
                              Chiêu thức {moveSortKey === 'name' ? (moveSortDesc ? '▼' : '▲') : ''}
                            </th>
                            <th style={{ padding: '6px 8px' }}>Hệ</th>
                            <th style={{ padding: '6px 8px' }}>Loại</th>
                            <th style={{ padding: '6px 8px', cursor: 'pointer' }} onClick={() => handleToggleMoveSort('power')}>
                              BP {moveSortKey === 'power' ? (moveSortDesc ? '▼' : '▲') : ''}
                            </th>
                            <th style={{ padding: '6px 8px', cursor: 'pointer' }} onClick={() => handleToggleMoveSort('accuracy')}>
                              Acc {moveSortKey === 'accuracy' ? (moveSortDesc ? '▼' : '▲') : ''}
                            </th>
                            <th style={{ padding: '6px 8px', cursor: 'pointer' }} onClick={() => handleToggleMoveSort('pp')}>
                              PP {moveSortKey === 'pp' ? (moveSortDesc ? '▼' : '▲') : ''}
                            </th>
                            <th style={{ padding: '6px 8px', textAlign: 'right' }}>Chọn</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredLearnableMoves.map(m => {
                            const isPicked = selectedMoves.includes(m.moveSlug);
                            const isStab = m.power && pokemonDetail.types.some(t => t.toLowerCase() === m.type.toLowerCase());
                            return (
                              <tr
                                key={m.moveSlug}
                                style={{
                                  borderBottom: '1px solid var(--border-color)',
                                  backgroundColor: isPicked ? 'var(--accent-light)' : 'transparent'
                                }}
                              >
                                <td style={{ padding: '5px 8px', fontWeight: 700 }} title={m.description}>
                                  <div>
                                    {m.name}
                                    {isStab && <span className="pb-stab-badge">STAB</span>}
                                  </div>
                                  <div style={{ fontSize: '0.67rem', fontWeight: 400, color: 'var(--text-muted)' }}>
                                    {m.methods.join(', ')}
                                  </div>
                                </td>
                                <td style={{ padding: '5px 8px' }}>
                                  <span className={`poke-type-badge badge-${m.type === '???' ? 'normal' : m.type.toLowerCase()}`} style={{ fontSize: '0.62rem', padding: '1px 6px' }}>
                                    {m.type}
                                  </span>
                                </td>
                                <td style={{ padding: '5px 8px' }}>
                                  <span className={getMoveCatClass(m.category)}>{m.category}</span>
                                </td>
                                <td style={{ padding: '5px 8px', fontWeight: 700 }}>{m.power ?? '—'}</td>
                                <td style={{ padding: '5px 8px' }}>{m.accuracy ? `${m.accuracy}%` : '—'}</td>
                                <td style={{ padding: '5px 8px' }}>{m.pp}</td>
                                <td style={{ padding: '5px 8px', textAlign: 'right' }}>
                                  <button
                                    type="button"
                                    className={`poke-btn poke-btn-sm ${isPicked ? 'poke-btn-primary' : 'poke-btn-secondary'}`}
                                    style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                                    disabled={!isPicked && selectedMoves.length >= 4}
                                    onClick={() => handleToggleMove(m.moveSlug)}
                                  >
                                    {isPicked ? '✓ Bỏ' : '+ Chọn'}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: FULL TEAM BUILDER PANEL */}
              {studioTab === 'team' && (
                <TeamBuilderPanel
                  currentUser={currentUser}
                  generation={selectedGenNum}
                  formatCode={selectedFormat}
                  meta={meta}
                  members={teamMembers}
                  editingTeamId={editingTeamId}
                  teamName={teamName}
                  teamNotes={teamNotes}
                  onTeamNameChange={setTeamName}
                  onTeamNotesChange={setTeamNotes}
                  onSetMembers={setTeamMembers}
                  onSetEditingTeamId={setEditingTeamId}
                  onEditSlotInBuilder={handleEditSlotFromTeam}
                  onSwitchFormatAndGen={onSwitchGenAndFormat}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
