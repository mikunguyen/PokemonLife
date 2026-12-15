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

export const PokemonBuildPage: React.FC<PokemonBuildPageProps> = ({
  currentUser,
  selectedGenNum,
  selectedFormat,
  onSelectFormat,
  onSwitchGenAndFormat
}) => {
  const [meta, setMeta] = useState<BuildGenerationMeta | null>(null);
  const [pokemonList, setPokemonList] = useState<BuildPokemonListItem[]>([]);
  const [selectedPokemonId, setSelectedPokemonId] = useState<number>(6); // Default Charizard
  const [pokemonDetail, setPokemonDetail] = useState<BuildPokemonDetail | null>(null);

  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
  const [statsConfig, setStatsConfig] = useState<BuildStatsConfig>(() => defaultStatsConfig(selectedGenNum));
  const [validationResult, setValidationResult] = useState<ValidateBuildResponse | null>(null);
  const [validating, setValidating] = useState(false);

  // Team Builder state
  const [teamMembers, setTeamMembers] = useState<TeamMemberConfig[]>([]);
  const [editingTeamId, setEditingTeamId] = useState<number | null>(null);
  const [teamName, setTeamName] = useState(`My Gen ${selectedGenNum} Team`);
  const [teamNotes, setTeamNotes] = useState('');
  const [teamMsg, setTeamMsg] = useState<string | null>(null);

  // Load Generation Metadata + Full Pokemon List when selectedGenNum changes
  useEffect(() => {
    let active = true;
    async function loadGenData() {
      setLoadingMeta(true);
      setError(null);
      setValidationResult(null);
      // Clear stale selections from previous generation immediately!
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

        // Ensure formatCode matches a valid format in this Generation
        if (!metaRes.formats.some(f => f.code === selectedFormat)) {
          const defFmt = metaRes.formats.find(f => f.isDefault)?.code || metaRes.formats[0]?.code || `gen${selectedGenNum}ou`;
          onSelectFormat(defFmt);
        }

        // Ensure selectedPokemonId is legal in this Generation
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

  // Apply a Build Preset into the Editor cleanly
  const applyPresetToEditor = useCallback((preset: BuildPreset, detail: BuildPokemonDetail) => {
    setEditingSlotIdx(null);
    setNickname('');
    setLevel(preset.statsConfig?.level || 100);
    setSelectedMoves(preset.moves.slice(0, 4));
    setValidationResult(null);

    if (selectedGenNum === 3) {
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

    if (preset.statsConfig) {
      setStatsConfig(preset.statsConfig);
    } else {
      setStatsConfig(defaultStatsConfig(selectedGenNum));
    }
  }, [selectedGenNum]);

  // Load selected Pokémon detail (Base stats, Gen learnset, Presets)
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

        // If we're NOT currently editing an existing team slot, auto-load first preset if available
        if (editingSlotIdx === null) {
          if (det.presets.length > 0) {
            const bestPreset = det.presets.find(p => p.formatCode === selectedFormat) || det.presets[0];
            applyPresetToEditor(bestPreset, det);
          } else {
            setLevel(100);
            setAbilitySlug(selectedGenNum === 3 ? (det.abilities[0]?.abilitySlug || '') : '');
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
    return pokemonDetail.learnableMoves.filter(m =>
      !s || m.name.toLowerCase().includes(s) || m.type.toLowerCase().includes(s) || m.category.toLowerCase().includes(s)
    );
  }, [pokemonDetail, moveSearch]);

  const localStats = useMemo(() => {
    if (!pokemonDetail || !meta) return null;
    return calculateLocalStats(selectedGenNum, pokemonDetail, { ...statsConfig, level }, nature, meta.natures);
  }, [pokemonDetail, meta, selectedGenNum, statsConfig, level, nature]);

  const evTotal = useMemo(() => {
    if (selectedGenNum < 3) return 0;
    const evs = statsConfig.evs || {};
    return (evs.hp ?? 0) + (evs.atk ?? 0) + (evs.def ?? 0) + (evs.spa ?? 0) + (evs.spd ?? 0) + (evs.spe ?? 0);
  }, [selectedGenNum, statsConfig]);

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
        abilitySlug: selectedGenNum === 3 ? (abilitySlug || null) : null,
        itemSlug: selectedGenNum >= 2 ? (itemSlug || null) : null,
        nature: selectedGenNum === 3 ? (nature || null) : null,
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

  const handleAddOrUpdateTeamSlot = () => {
    if (!pokemonDetail) return;
    if (selectedMoves.length === 0) {
      setTeamMsg('⚠️ Vui lòng chọn ít nhất 1 chiêu thức trước khi thêm vào Team.');
      setTimeout(() => setTeamMsg(null), 3000);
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
      abilitySlug: selectedGenNum === 3 ? (abilitySlug || null) : null,
      itemSlug: selectedGenNum >= 2 ? (itemSlug || null) : null,
      nature: selectedGenNum === 3 ? (nature || null) : null,
      moves: selectedMoves.slice(0, 4),
      statsConfig: { ...statsConfig, level }
    };

    if (editingSlotIdx !== null) {
      setTeamMembers(prev => prev.map((m, i) => (i === editingSlotIdx ? memberPayload : m)));
      setEditingSlotIdx(null);
      setTeamMsg(`✓ Đã cập nhật ${pokemonDetail.displayName} tại Slot #${memberPayload.slotIndex}.`);
    } else {
      if (teamMembers.length >= 6) {
        setTeamMsg('⚠️ Đội hình đã đạt tối đa 6 Pokémon.');
        setTimeout(() => setTeamMsg(null), 3000);
        return;
      }
      setTeamMembers(prev => [...prev, memberPayload]);
      setTeamMsg(`✓ Đã thêm ${pokemonDetail.displayName} vào Slot #${memberPayload.slotIndex}.`);
    }
    setTimeout(() => setTeamMsg(null), 3000);
  };

  const handleEditSlotFromTeam = (slotIdx: number, member: TeamMemberConfig) => {
    setEditingSlotIdx(slotIdx);
    setSelectedPokemonId(member.pokemonId);
    setNickname(member.nickname || '');
    setLevel(member.level || 100);
    setAbilitySlug(member.abilitySlug || '');
    setItemSlug(member.itemSlug || '');
    setNature(member.nature || (selectedGenNum === 3 ? 'Serious' : ''));
    setSelectedMoves(member.moves);
    setStatsConfig(member.statsConfig || defaultStatsConfig(selectedGenNum));
    window.scrollTo({ top: 180, behavior: 'smooth' });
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

  return (
    <div>
      {/* 1. Format Bar (Strictly matching active Generation!) */}
      <div className="poke-format-bar">
        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginRight: '0.5rem' }}>
          Gen {selectedGenNum} Formats:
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

      {/* 2. Generation Mechanics Rules Banner */}
      <div
        style={{
          backgroundColor: 'var(--card-bg)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-md)',
          padding: '0.85rem 1.25rem',
          marginBottom: '1.25rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem'
        }}
      >
        <div>
          <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-main)' }}>
            {meta.mechanics.name} • <span style={{ color: 'var(--accent-primary)' }}>{selectedFormat.toUpperCase()}</span>
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
            Cơ chế: <strong>{meta.mechanics.physicalSpecialRule}</strong> • Chỉ số:{' '}
            <strong>{meta.mechanics.statSystem === 'dv-statexp' ? 'DVs (0–15) & Stat Exp (0–65535)' : 'IVs (0–31) & EVs (510 max)'}</strong>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', fontSize: '0.74rem', fontWeight: 700 }}>
          <span style={{ padding: '3px 8px', borderRadius: '6px', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
            {pokemonList.length} Pokémon (#001–#{meta.mechanics.maxSpeciesId})
          </span>
          <span style={{ padding: '3px 8px', borderRadius: '6px', backgroundColor: meta.mechanics.hasAbilities ? 'var(--strength-bg)' : 'var(--well-bg)', color: meta.mechanics.hasAbilities ? 'var(--strength-text)' : 'var(--text-muted)' }}>
            {meta.mechanics.hasAbilities ? `✓ Abilities (${meta.abilities.length})` : '✕ No Abilities'}
          </span>
          <span style={{ padding: '3px 8px', borderRadius: '6px', backgroundColor: meta.mechanics.hasHeldItems ? 'var(--strength-bg)' : 'var(--well-bg)', color: meta.mechanics.hasHeldItems ? 'var(--strength-text)' : 'var(--text-muted)' }}>
            {meta.mechanics.hasHeldItems ? `✓ Held Items (${meta.items.length})` : '✕ No Held Items'}
          </span>
          <span style={{ padding: '3px 8px', borderRadius: '6px', backgroundColor: meta.mechanics.hasNatures ? 'var(--strength-bg)' : 'var(--well-bg)', color: meta.mechanics.hasNatures ? 'var(--strength-text)' : 'var(--text-muted)' }}>
            {meta.mechanics.hasNatures ? `✓ Natures (${meta.natures.length})` : '✕ No Natures'}
          </span>
        </div>
      </div>

      {/* 3. Main Workspace Grid: Left (Pokemon Selector) + Right (Build Presets & Editor) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem', alignItems: 'start' }}>
        {/* LEFT COLUMN: POKEMON SEARCH & SELECTION */}
        <div className="poke-card" style={{ padding: '1.15rem', borderRadius: 'var(--radius-lg)' }}>
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
            🔍 Chọn Pokémon Gen {selectedGenNum} ({filteredPokemon.length})
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <input
              type="text"
              className="poke-input"
              style={{ width: '100%', padding: '0.45rem 0.7rem', borderRadius: '6px' }}
              placeholder="Tìm theo tên hoặc số Pokédex (#006, Charizard...)"
              value={pokeSearch}
              onChange={e => setPokeSearch(e.target.value)}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              <select
                className="poke-select"
                style={{ padding: '0.4rem 0.55rem', borderRadius: '6px' }}
                value={pokeTypeFilter}
                onChange={e => setPokeTypeFilter(e.target.value)}
              >
                <option value="All">Tất cả hệ (Types)</option>
                {['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', ...(selectedGenNum >= 2 ? ['Dark', 'Steel'] : [])].map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <select
                className="poke-select"
                style={{ padding: '0.4rem 0.55rem', borderRadius: '6px' }}
                value={pokeTierFilter}
                onChange={e => setPokeTierFilter(e.target.value)}
              >
                <option value="All">Tất cả Tier</option>
                <option value="UBERS">Ubers</option>
                <option value="OU">OU</option>
                <option value="UU">UU</option>
                <option value="RU">RU</option>
                <option value="NU">NU</option>
                <option value="PU">PU</option>
                <option value="UNRANKED">Unranked</option>
              </select>
            </div>
          </div>

          <div style={{ maxHeight: '580px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.4rem', paddingRight: '4px' }}>
            {filteredPokemon.map(p => {
              const isSelected = p.pokemonId === selectedPokemonId;
              return (
                <button
                  key={p.pokemonId}
                  type="button"
                  onClick={() => {
                    setEditingSlotIdx(null);
                    setSelectedPokemonId(p.pokemonId);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    padding: '0.45rem 0.65rem',
                    borderRadius: '8px',
                    border: isSelected ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                    backgroundColor: isSelected ? 'var(--accent-light)' : 'var(--well-bg)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    width: '100%',
                    color: 'inherit'
                  }}
                >
                  <img
                    src={p.spriteUrl || p.artworkUrl || ''}
                    alt={p.displayName}
                    style={{ width: '38px', height: '38px', objectFit: 'contain', flexShrink: 0 }}
                    loading="lazy"
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                      <strong style={{ fontSize: '0.86rem', color: isSelected ? 'var(--accent-primary)' : 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {p.pokedexNumber} {p.displayName}
                      </strong>
                      <span style={{ fontSize: '0.66rem', fontWeight: 800, padding: '1px 5px', borderRadius: '4px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                        {p.tier}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px' }}>
                      <div style={{ display: 'flex', gap: '3px' }}>
                        {p.types.map(t => (
                          <span key={t} className={`poke-type-badge badge-${t.toLowerCase()}`} style={{ fontSize: '0.6rem', padding: '1px 5px' }}>
                            {t}
                          </span>
                        ))}
                      </div>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        {p.hasCompetitivePreset ? `★ ${p.presetCount} sets` : 'Basic build'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: PRESETS + INTERACTIVE BUILD EDITOR */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {loadingDetail || !pokemonDetail ? (
            <div className="poke-card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
              ⏳ Đang tải hồ sơ chiến đấu...
            </div>
          ) : (
            <>
              {/* A. POKEMON HEADER & PRESETS */}
              <div className="poke-card" style={{ padding: '1.25rem', borderRadius: 'var(--radius-lg)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                  <img
                    src={pokemonDetail.artworkUrl || pokemonDetail.spriteUrl || ''}
                    alt={pokemonDetail.displayName}
                    style={{ width: '80px', height: '80px', objectFit: 'contain' }}
                  />
                  <div style={{ flex: 1, minWidth: '180px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-main)' }}>
                        {pokemonDetail.pokedexNumber} {pokemonDetail.displayName}
                      </h2>
                      <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '2px 7px', borderRadius: '4px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)' }}>
                        {pokemonDetail.tier}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '4px', marginTop: '4px', flexWrap: 'wrap' }}>
                      {pokemonDetail.types.map(t => (
                        <span key={t} className={`poke-type-badge badge-${t.toLowerCase()}`}>{t}</span>
                      ))}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '6px' }}>
                      Base Stats (Gen {selectedGenNum}): HP <strong>{pokemonDetail.baseHp}</strong> • Atk <strong>{pokemonDetail.baseAtk}</strong> • Def <strong>{pokemonDetail.baseDef}</strong> •{' '}
                      {selectedGenNum === 1 ? (
                        <>Special <strong>{pokemonDetail.baseSpA}</strong></>
                      ) : (
                        <>SpA <strong>{pokemonDetail.baseSpA}</strong> • SpD <strong>{pokemonDetail.baseSpD}</strong></>
                      )}{' '}
                      • Spe <strong>{pokemonDetail.baseSpe}</strong>
                    </div>
                  </div>
                </div>

                {/* Build Presets Selector */}
                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.9rem' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-main)', textTransform: 'uppercase', marginBottom: '0.6rem' }}>
                    📚 Bộ Build Gợi Ý ({pokemonDetail.presets.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', maxHeight: '260px', overflowY: 'auto' }}>
                    {pokemonDetail.presets.map(preset => {
                      const isCompetitive = preset.buildSourceType === 'Competitive Analysis' || preset.buildSourceType === 'Recommended';
                      return (
                        <div
                          key={preset.id}
                          style={{
                            padding: '0.75rem',
                            borderRadius: '8px',
                            border: '1px solid var(--border-color)',
                            backgroundColor: 'var(--well-bg)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.35rem'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>
                                [{preset.formatCode.toUpperCase()}] {preset.setName}
                              </strong>
                              <span
                                style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  backgroundColor: isCompetitive ? 'var(--badge-confirmed-bg)' : 'var(--badge-pending-bg)',
                                  color: isCompetitive ? 'var(--badge-confirmed-text)' : 'var(--badge-pending-text)'
                                }}
                              >
                                {preset.buildSourceType}
                              </span>
                              <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '4px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                                {preset.role}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="poke-btn poke-btn-primary poke-btn-sm"
                              style={{ padding: '3px 10px', fontSize: '0.75rem' }}
                              onClick={() => applyPresetToEditor(preset, pokemonDetail)}
                            >
                              Áp dụng Preset
                            </button>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                            {preset.tacticalNotes}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            Nguồn: {preset.sourceAttribution}
                            {preset.pros && ` • Ưu điểm: ${preset.pros}`}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* B. INTERACTIVE CUSTOM BUILD EDITOR */}
              <div className="poke-card" style={{ padding: '1.25rem', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    🛠️ Tự Xây Dựng Build {editingSlotIdx !== null ? `(Đang sửa Slot #${editingSlotIdx + 1})` : ''}
                  </h3>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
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
                      {editingSlotIdx !== null ? '✓ Lưu vào Slot' : '+ Thêm vào Team'}
                    </button>
                  </div>
                </div>

                {teamMsg && (
                  <div style={{ padding: '0.55rem 0.85rem', borderRadius: '6px', backgroundColor: 'var(--info-bg)', border: '1px solid var(--info-border)', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    {teamMsg}
                  </div>
                )}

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
                    <strong>{validationResult.isValid ? '✓ Build hợp lệ 100% theo luật Gen ' + selectedGenNum : '✕ Build không hợp lệ:'}</strong>
                    {validationResult.errors.length > 0 && (
                      <ul style={{ margin: '4px 0 0', paddingLeft: '1.2rem' }}>
                        {validationResult.errors.map((e, i) => <li key={i}>{e}</li>)}
                      </ul>
                    )}
                  </div>
                )}

                {/* Identity & Gen-Specific Attributes */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '3px' }}>
                      Nickname (tùy chọn)
                    </label>
                    <input
                      type="text"
                      className="poke-input"
                      style={{ width: '100%', padding: '0.4rem 0.6rem', borderRadius: '6px' }}
                      value={nickname}
                      onChange={e => setNickname(e.target.value)}
                      placeholder={pokemonDetail.displayName}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '3px' }}>
                      Level (1–100)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      className="poke-input"
                      style={{ width: '100%', padding: '0.4rem 0.6rem', borderRadius: '6px' }}
                      value={level}
                      onChange={e => setLevel(Math.max(1, Math.min(100, Number(e.target.value) || 100)))}
                    />
                  </div>

                  {/* Held Item (Gen 2 & Gen 3 ONLY) */}
                  {meta.mechanics.hasHeldItems && (
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '3px' }}>
                        Held Item (Gen {selectedGenNum})
                      </label>
                      <select
                        className="poke-select"
                        style={{ width: '100%', padding: '0.4rem 0.6rem', borderRadius: '6px' }}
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

                  {/* Ability (Gen 3 ONLY) */}
                  {meta.mechanics.hasAbilities && (
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '3px' }}>
                        Ability (Gen 3)
                      </label>
                      <select
                        className="poke-select"
                        style={{ width: '100%', padding: '0.4rem 0.6rem', borderRadius: '6px' }}
                        value={abilitySlug}
                        onChange={e => setAbilitySlug(e.target.value)}
                      >
                        {pokemonDetail.abilities.map(ab => (
                          <option key={ab.abilitySlug} value={ab.abilitySlug}>
                            {ab.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Nature (Gen 3 ONLY) */}
                  {meta.mechanics.hasNatures && (
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '3px' }}>
                        Nature (Gen 3)
                      </label>
                      <select
                        className="poke-select"
                        style={{ width: '100%', padding: '0.4rem 0.6rem', borderRadius: '6px' }}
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

                {/* Selected Item / Ability Description */}
                {(itemSlug || abilitySlug) && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', backgroundColor: 'var(--well-bg)', padding: '0.55rem 0.75rem', borderRadius: '6px' }}>
                    {meta.mechanics.hasAbilities && abilitySlug && (
                      <div>
                        <strong>Ability:</strong> {pokemonDetail.abilities.find(a => a.abilitySlug === abilitySlug)?.shortEffect || ''}
                      </div>
                    )}
                    {meta.mechanics.hasHeldItems && itemSlug && (
                      <div>
                        <strong>Item:</strong> {meta.items.find(i => i.itemSlug === itemSlug)?.description || ''}
                      </div>
                    )}
                  </div>
                )}

                {/* STAT CONFIGURATOR: Gen 1-2 DVs/StatExp vs Gen 3 IVs/EVs */}
                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.85rem' }}>
                  {selectedGenNum <= 2 ? (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                        <strong style={{ fontSize: '0.84rem', color: 'var(--text-main)' }}>
                          📊 DVs (0–15) & Stat Experience (0–65535) — Gen {selectedGenNum}
                        </strong>
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                          HP DV tự tính theo bit lẻ: <strong>{computedHpDv}</strong>
                        </span>
                      </div>
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                          <thead>
                            <tr style={{ color: 'var(--text-secondary)', textAlign: 'left', borderBottom: '1px solid var(--border-color)' }}>
                              <th style={{ padding: '4px 6px' }}>Chỉ số</th>
                              <th style={{ padding: '4px 6px' }}>Base</th>
                              <th style={{ padding: '4px 6px' }}>DV (0–15)</th>
                              <th style={{ padding: '4px 6px' }}>Stat Exp (0–65535)</th>
                              <th style={{ padding: '4px 6px', textAlign: 'right' }}>Kết quả Lv.{level}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {[
                              { key: 'hp', label: 'HP', base: pokemonDetail.baseHp, val: localStats?.hp, dvReadOnly: true },
                              { key: 'atk', label: 'Attack', base: pokemonDetail.baseAtk, val: localStats?.atk, dvReadOnly: false },
                              { key: 'def', label: 'Defense', base: pokemonDetail.baseDef, val: localStats?.def, dvReadOnly: false },
                              { key: 'spc', label: selectedGenNum === 1 ? 'Special (SpA/SpD)' : `Special (SpA ${pokemonDetail.baseSpA}/SpD ${pokemonDetail.baseSpD})`, base: pokemonDetail.baseSpA, val: selectedGenNum === 1 ? localStats?.spA : undefined, dvReadOnly: false },
                              { key: 'spe', label: 'Speed', base: pokemonDetail.baseSpe, val: localStats?.spe, dvReadOnly: false }
                            ].map(row => (
                              <tr key={row.key} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                <td style={{ padding: '5px 6px', fontWeight: 700 }}>{row.label}</td>
                                <td style={{ padding: '5px 6px', color: 'var(--text-secondary)' }}>{row.base}</td>
                                <td style={{ padding: '5px 6px' }}>
                                  {row.dvReadOnly ? (
                                    <span style={{ fontWeight: 700, color: 'var(--text-muted)' }}>{computedHpDv}</span>
                                  ) : (
                                    <input
                                      type="number"
                                      min={0}
                                      max={15}
                                      className="poke-input"
                                      style={{ width: '64px', padding: '2px 6px', borderRadius: '4px' }}
                                      value={statsConfig.dvs?.[row.key] ?? 15}
                                      onChange={e => {
                                        const v = Math.max(0, Math.min(15, Number(e.target.value) || 0));
                                        setStatsConfig(prev => ({ ...prev, dvs: { ...(prev.dvs || {}), [row.key]: v } }));
                                      }}
                                    />
                                  )}
                                </td>
                                <td style={{ padding: '5px 6px' }}>
                                  <input
                                    type="number"
                                    min={0}
                                    max={65535}
                                    step={1024}
                                    className="poke-input"
                                    style={{ width: '96px', padding: '2px 6px', borderRadius: '4px' }}
                                    value={statsConfig.statExp?.[row.key] ?? 65535}
                                    onChange={e => {
                                      const v = Math.max(0, Math.min(65535, Number(e.target.value) || 0));
                                      setStatsConfig(prev => ({ ...prev, statExp: { ...(prev.statExp || {}), [row.key]: v } }));
                                    }}
                                  />
                                </td>
                                <td style={{ padding: '5px 6px', textAlign: 'right', fontWeight: 800, color: 'var(--accent-primary)' }}>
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
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                        <strong style={{ fontSize: '0.84rem', color: 'var(--text-main)' }}>
                          📊 IVs (0–31) & EVs (tối đa 255/chỉ số) — Gen 3
                        </strong>
                        <span style={{ fontSize: '0.78rem', fontWeight: 800, color: evTotal > 510 ? 'var(--weakness-text)' : 'var(--badge-delivered-text)' }}>
                          Tổng EVs: {evTotal} / 510
                        </span>
                      </div>
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                          <thead>
                            <tr style={{ color: 'var(--text-secondary)', textAlign: 'left', borderBottom: '1px solid var(--border-color)' }}>
                              <th style={{ padding: '4px 6px' }}>Chỉ số</th>
                              <th style={{ padding: '4px 6px' }}>Base</th>
                              <th style={{ padding: '4px 6px' }}>IV (0–31)</th>
                              <th style={{ padding: '4px 6px' }}>EV (0–255)</th>
                              <th style={{ padding: '4px 6px', textAlign: 'right' }}>Kết quả Lv.{level}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {[
                              { key: 'hp', label: 'HP', base: pokemonDetail.baseHp, val: localStats?.hp },
                              { key: 'atk', label: 'Attack', base: pokemonDetail.baseAtk, val: localStats?.atk },
                              { key: 'def', label: 'Defense', base: pokemonDetail.baseDef, val: localStats?.def },
                              { key: 'spa', label: 'Sp. Atk', base: pokemonDetail.baseSpA, val: localStats?.spA },
                              { key: 'spd', label: 'Sp. Def', base: pokemonDetail.baseSpD, val: localStats?.spD },
                              { key: 'spe', label: 'Speed', base: pokemonDetail.baseSpe, val: localStats?.spe }
                            ].map(row => (
                              <tr key={row.key} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                <td style={{ padding: '5px 6px', fontWeight: 700 }}>{row.label}</td>
                                <td style={{ padding: '5px 6px', color: 'var(--text-secondary)' }}>{row.base}</td>
                                <td style={{ padding: '5px 6px' }}>
                                  <input
                                    type="number"
                                    min={0}
                                    max={31}
                                    className="poke-input"
                                    style={{ width: '64px', padding: '2px 6px', borderRadius: '4px' }}
                                    value={statsConfig.ivs?.[row.key] ?? 31}
                                    onChange={e => {
                                      const v = Math.max(0, Math.min(31, Number(e.target.value) || 0));
                                      setStatsConfig(prev => ({ ...prev, ivs: { ...(prev.ivs || {}), [row.key]: v } }));
                                    }}
                                  />
                                </td>
                                <td style={{ padding: '5px 6px' }}>
                                  <input
                                    type="number"
                                    min={0}
                                    max={255}
                                    step={4}
                                    className="poke-input"
                                    style={{ width: '74px', padding: '2px 6px', borderRadius: '4px' }}
                                    value={statsConfig.evs?.[row.key] ?? 0}
                                    onChange={e => {
                                      const v = Math.max(0, Math.min(255, Number(e.target.value) || 0));
                                      setStatsConfig(prev => ({ ...prev, evs: { ...(prev.evs || {}), [row.key]: v } }));
                                    }}
                                  />
                                </td>
                                <td style={{ padding: '5px 6px', textAlign: 'right', fontWeight: 800, color: 'var(--accent-primary)' }}>
                                  {row.val}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>

                {/* MOVE SELECTOR (4 SLOTS FROM LEGAL LEARNSET ONLY) */}
                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.85rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <strong style={{ fontSize: '0.84rem', color: 'var(--text-main)' }}>
                      ⚔️ Chiêu thức hợp lệ ({selectedMoves.length}/4 đã chọn • {pokemonDetail.learnableMoves.length} chiêu trong Gen {selectedGenNum})
                    </strong>
                    <input
                      type="text"
                      className="poke-input"
                      style={{ padding: '0.35rem 0.65rem', borderRadius: '6px', minWidth: '210px' }}
                      placeholder="Tìm chiêu theo tên, hệ, Physical/Special..."
                      value={moveSearch}
                      onChange={e => setMoveSearch(e.target.value)}
                    />
                  </div>

                  {/* Selected 4 Move Slots */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.45rem', marginBottom: '0.75rem' }}>
                    {[0, 1, 2, 3].map(idx => {
                      const slug = selectedMoves[idx];
                      const mv = slug ? pokemonDetail.learnableMoves.find(m => m.moveSlug === slug) : null;
                      return (
                        <div
                          key={idx}
                          style={{
                            padding: '0.45rem 0.65rem',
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
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                                  {mv.type} • {mv.category} {mv.power ? `• ${mv.power} BP` : ''}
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

                  {/* Learnable Moves Table */}
                  <div style={{ maxHeight: '240px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '6px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ backgroundColor: 'var(--well-bg)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                          <th style={{ padding: '6px 8px' }}>Chiêu thức</th>
                          <th style={{ padding: '6px 8px' }}>Hệ</th>
                          <th style={{ padding: '6px 8px' }}>Phân loại (Gen {selectedGenNum})</th>
                          <th style={{ padding: '6px 8px' }}>Power</th>
                          <th style={{ padding: '6px 8px' }}>Acc</th>
                          <th style={{ padding: '6px 8px' }}>PP</th>
                          <th style={{ padding: '6px 8px', textAlign: 'right' }}>Chọn</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredLearnableMoves.map(m => {
                          const isPicked = selectedMoves.includes(m.moveSlug);
                          return (
                            <tr
                              key={m.moveSlug}
                              style={{
                                borderBottom: '1px solid var(--border-color)',
                                backgroundColor: isPicked ? 'var(--accent-light)' : 'transparent'
                              }}
                            >
                              <td style={{ padding: '5px 8px', fontWeight: 700 }} title={m.description}>
                                <div>{m.name}</div>
                                <div style={{ fontSize: '0.68rem', fontWeight: 400, color: 'var(--text-muted)' }}>
                                  {m.methods.join(', ')}
                                </div>
                              </td>
                              <td style={{ padding: '5px 8px' }}>
                                <span className={`poke-type-badge badge-${m.type === '???' ? 'normal' : m.type.toLowerCase()}`} style={{ fontSize: '0.64rem', padding: '1px 6px' }}>
                                  {m.type}
                                </span>
                              </td>
                              <td style={{ padding: '5px 8px', fontWeight: 600 }}>{m.category}</td>
                              <td style={{ padding: '5px 8px' }}>{m.power ?? '—'}</td>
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
                                  {isPicked ? '✓ Đã chọn' : '+ Chọn'}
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
            </>
          )}
        </div>
      </div>

      {/* 4. TEAM BUILDER SECTION */}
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
    </div>
  );
};
