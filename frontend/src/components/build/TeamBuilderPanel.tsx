import React, { useState, useEffect, useCallback, useMemo } from 'react';
import type { User } from '../../types/auth';
import type {
  BuildGenerationMeta,
  TeamData,
  TeamMemberConfig,
  SaveTeamPayload
} from '../../types/build';
import {
  buildApi,
  getBuildErrorMessage,
  exportTeamToShowdownText
} from '../../services/buildApi';

interface TeamBuilderPanelProps {
  currentUser: User | null;
  generation: number;
  formatCode: string;
  meta: BuildGenerationMeta;
  members: TeamMemberConfig[];
  editingTeamId: number | null;
  teamName: string;
  teamNotes: string;
  onTeamNameChange: (name: string) => void;
  onTeamNotesChange: (notes: string) => void;
  onSetMembers: (members: TeamMemberConfig[]) => void;
  onSetEditingTeamId: (id: number | null) => void;
  onEditSlotInBuilder: (slotIndex: number, member: TeamMemberConfig) => void;
  onSwitchFormatAndGen: (gen: number, fmt: string) => void;
}

const GUEST_TEAMS_KEY = 'pokemonlife_guest_teams_v1';

// Authentic Gen 1-3 Defensive Type Multipliers (for Team Weakness Overview)
const TYPE_WEAKNESSES_GEN23: Record<string, Record<string, number>> = {
  Normal: { Fighting: 2, Ghost: 0 },
  Fire: { Water: 2, Ground: 2, Rock: 2, Fire: 0.5, Grass: 0.5, Ice: 0.5, Bug: 0.5, Steel: 0.5 },
  Water: { Electric: 2, Grass: 2, Fire: 0.5, Water: 0.5, Ice: 0.5, Steel: 0.5 },
  Electric: { Ground: 2, Electric: 0.5, Flying: 0.5, Steel: 0.5 },
  Grass: { Fire: 2, Ice: 2, Poison: 2, Flying: 2, Bug: 2, Water: 0.5, Electric: 0.5, Grass: 0.5, Ground: 0.5 },
  Ice: { Fire: 2, Fighting: 2, Rock: 2, Steel: 2, Ice: 0.5 },
  Fighting: { Flying: 2, Psychic: 2, Bug: 0.5, Rock: 0.5, Dark: 0.5 },
  Poison: { Ground: 2, Psychic: 2, Grass: 0.5, Fighting: 0.5, Poison: 0.5, Bug: 0.5 },
  Ground: { Water: 2, Grass: 2, Ice: 2, Poison: 0.5, Rock: 0.5, Electric: 0 },
  Flying: { Electric: 2, Ice: 2, Rock: 2, Grass: 0.5, Fighting: 0.5, Bug: 0.5, Ground: 0 },
  Psychic: { Bug: 2, Ghost: 2, Dark: 2, Fighting: 0.5, Psychic: 0.5 },
  Bug: { Fire: 2, Flying: 2, Rock: 2, Grass: 0.5, Fighting: 0.5, Ground: 0.5 },
  Rock: { Water: 2, Grass: 2, Fighting: 2, Ground: 2, Steel: 2, Normal: 0.5, Fire: 0.5, Poison: 0.5, Flying: 0.5 },
  Ghost: { Ghost: 2, Dark: 2, Poison: 0.5, Bug: 0.5, Normal: 0, Fighting: 0 },
  Dragon: { Ice: 2, Dragon: 2, Fire: 0.5, Water: 0.5, Electric: 0.5, Grass: 0.5 },
  Dark: { Fighting: 2, Bug: 2, Ghost: 0.5, Dark: 0.5, Psychic: 0 },
  Steel: { Fire: 2, Fighting: 2, Ground: 2, Normal: 0.5, Grass: 0.5, Ice: 0.5, Flying: 0.5, Psychic: 0.5, Bug: 0.5, Rock: 0.5, Ghost: 0.5, Dragon: 0.5, Dark: 0.5, Steel: 0.5, Poison: 0 }
};

function getGen1TypeMult(atkType: string, defTypes: string[]): number {
  let mult = 1;
  for (const dt of defTypes) {
    if (dt === 'Psychic' && atkType === 'Ghost') { mult *= 0; continue; } // Gen 1 Ghost bug!
    if (dt === 'Fire' && atkType === 'Ice') { mult *= 1; continue; } // Gen 1 Ice neutral to Fire!
    if (dt === 'Poison' && atkType === 'Bug') { mult *= 2; continue; } // Gen 1 Bug 2x Poison
    if (dt === 'Bug' && atkType === 'Poison') { mult *= 2; continue; } // Gen 1 Poison 2x Bug
    const m = TYPE_WEAKNESSES_GEN23[dt]?.[atkType];
    if (m !== undefined) mult *= m;
  }
  return mult;
}

function getGen23TypeMult(atkType: string, defTypes: string[]): number {
  let mult = 1;
  for (const dt of defTypes) {
    const m = TYPE_WEAKNESSES_GEN23[dt]?.[atkType];
    if (m !== undefined) mult *= m;
  }
  return mult;
}

export const TeamBuilderPanel: React.FC<TeamBuilderPanelProps> = ({
  currentUser,
  generation,
  formatCode,
  meta,
  members,
  editingTeamId,
  teamName,
  teamNotes,
  onTeamNameChange,
  onTeamNotesChange,
  onSetMembers,
  onSetEditingTeamId,
  onEditSlotInBuilder,
  onSwitchFormatAndGen
}) => {
  const [savedTeams, setSavedTeams] = useState<TeamData[]>([]);
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const showNotice = (text: string, type: 'success' | 'error' = 'success') => {
    setStatusMsg({ text, type });
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const loadTeams = useCallback(async () => {
    if (!currentUser) {
      try {
        const raw = localStorage.getItem(GUEST_TEAMS_KEY);
        const parsed = raw ? (JSON.parse(raw) as TeamData[]) : [];
        setSavedTeams(parsed);
      } catch {
        setSavedTeams([]);
      }
      return;
    }
    setLoadingTeams(true);
    try {
      const list = await buildApi.getMyTeams();
      setSavedTeams(list);
    } catch (err: unknown) {
      showNotice(getBuildErrorMessage(err, 'Không thể tải danh sách đội hình.'), 'error');
    } finally {
      setLoadingTeams(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadTeams();
  }, [loadTeams]);

  const moveNameMap = useMemo(() => new Map(meta.moves.map(m => [m.moveSlug, m.name])), [meta.moves]);
  const itemNameMap = useMemo(() => new Map(meta.items.map(i => [i.itemSlug, i.name])), [meta.items]);
  const abilNameMap = useMemo(() => new Map(meta.abilities.map(a => [a.abilitySlug, a.name])), [meta.abilities]);

  const handleSaveTeam = async () => {
    if (!teamName.trim()) {
      showNotice('Vui lòng nhập tên đội hình trước khi lưu.', 'error');
      return;
    }
    if (members.length === 0) {
      showNotice('Đội hình phải có ít nhất 1 Pokémon.', 'error');
      return;
    }

    const payload: SaveTeamPayload = {
      name: teamName.trim(),
      generation,
      formatCode,
      notes: teamNotes.trim() || null,
      members: members.map((m, idx) => ({
        slotIndex: idx + 1,
        pokemonId: m.pokemonId,
        nickname: m.nickname || null,
        level: m.level || 100,
        abilitySlug: generation >= 3 ? (m.abilitySlug || null) : null,
        itemSlug: generation >= 2 ? (m.itemSlug || null) : null,
        nature: generation >= 3 ? (m.nature || null) : null,
        moves: m.moves,
        statsConfig: m.statsConfig
      }))
    };

    if (!currentUser) {
      // Guest localStorage persistence
      const now = new Date().toISOString();
      const id = editingTeamId ?? Date.now();
      const guestTeam: TeamData = {
        id,
        name: payload.name,
        generation,
        formatCode,
        notes: payload.notes,
        createdAt: now,
        updatedAt: now,
        members: members.map((m, idx) => ({ ...m, slotIndex: idx + 1 }))
      };
      const next = editingTeamId
        ? savedTeams.map(t => (t.id === editingTeamId ? guestTeam : t))
        : [guestTeam, ...savedTeams];
      setSavedTeams(next);
      onSetEditingTeamId(id);
      try {
        localStorage.setItem(GUEST_TEAMS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      showNotice(`Đã lưu đội hình "${payload.name}" trên trình duyệt!`);
      return;
    }

    setSaving(true);
    try {
      let saved: TeamData;
      if (editingTeamId) {
        saved = await buildApi.updateTeam(editingTeamId, payload);
        showNotice(`Đã cập nhật đội hình "${saved.name}" trong SQLite!`);
      } else {
        saved = await buildApi.createTeam(payload);
        onSetEditingTeamId(saved.id);
        showNotice(`Đã tạo và lưu đội hình "${saved.name}" vào SQLite!`);
      }
      await loadTeams();
    } catch (err: unknown) {
      showNotice(getBuildErrorMessage(err, 'Không thể lưu đội hình. Vui lòng kiểm tra tính hợp lệ từng thành viên.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadTeam = (team: TeamData) => {
    onSetEditingTeamId(team.id);
    onTeamNameChange(team.name);
    onTeamNotesChange(team.notes || '');
    onSetMembers(team.members);
    if (team.generation !== generation || team.formatCode !== formatCode) {
      onSwitchFormatAndGen(team.generation, team.formatCode);
    }
    showNotice(`Đã nạp đội hình "${team.name}" (${team.members.length} Pokémon).`);
  };

  const handleDeleteTeam = async (team: TeamData) => {
    if (!currentUser) {
      const next = savedTeams.filter(t => t.id !== team.id);
      setSavedTeams(next);
      try {
        localStorage.setItem(GUEST_TEAMS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      if (editingTeamId === team.id) onSetEditingTeamId(null);
      showNotice(`Đã xóa đội hình "${team.name}".`);
      return;
    }

    try {
      await buildApi.deleteTeam(team.id);
      if (editingTeamId === team.id) onSetEditingTeamId(null);
      await loadTeams();
      showNotice(`Đã xóa đội hình "${team.name}".`);
    } catch (err: unknown) {
      showNotice(getBuildErrorMessage(err, 'Không thể xóa đội hình.'), 'error');
    }
  };

  const handleRemoveSlot = (idx: number) => {
    const next = members.filter((_, i) => i !== idx).map((m, i) => ({ ...m, slotIndex: i + 1 }));
    onSetMembers(next);
  };

  const handleNewTeam = () => {
    onSetEditingTeamId(null);
    onTeamNameChange(`My Gen ${generation} Team`);
    onTeamNotesChange('');
    onSetMembers([]);
  };

  // Team Weakness Overview
  const teamTypeAnalysis = useMemo(() => {
    if (members.length === 0) return [];
    const atkTypes = generation === 1
      ? ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon']
      : ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel'];

    return atkTypes.map(t => {
      let weakCount = 0;
      let resistCount = 0;
      for (const m of members) {
        const mult = generation === 1 ? getGen1TypeMult(t, m.types) : getGen23TypeMult(t, m.types);
        if (mult > 1) weakCount++;
        else if (mult < 1) resistCount++;
      }
      return { type: t, weakCount, resistCount };
    }).filter(x => x.weakCount >= 2 || x.resistCount >= 2);
  }, [members, generation]);

  const exportedText = useMemo(() => {
    if (!exportOpen) return '';
    return exportTeamToShowdownText(
      teamName || `Gen ${generation} Team`,
      generation,
      formatCode,
      members,
      meta.moves,
      meta.items,
      meta.abilities
    );
  }, [exportOpen, teamName, generation, formatCode, members, meta]);

  return (
    <div className="poke-card" style={{ padding: '1.5rem', marginTop: '1.75rem', borderRadius: 'var(--radius-lg)' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}>
            🛡️ Team Builder (Gen {generation} • {formatCode.toUpperCase()})
          </h2>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            {currentUser
              ? `Đội hình được kiểm tra hợp lệ và lưu vào SQLite theo tài khoản ${currentUser.username}.`
              : 'Chế độ khách: lưu tạm ở trình duyệt (Local). Đăng nhập để lưu đội hình vào SQLite.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={handleNewTeam}>
            + Đội hình mới
          </button>
          <button
            type="button"
            className="poke-btn poke-btn-secondary poke-btn-sm"
            disabled={members.length === 0}
            onClick={() => { setCopied(false); setExportOpen(true); }}
          >
            📋 Export Text
          </button>
          <button
            type="button"
            className="poke-btn poke-btn-primary poke-btn-sm"
            disabled={saving || members.length === 0}
            onClick={() => void handleSaveTeam()}
          >
            {saving ? 'Đang lưu...' : (editingTeamId ? '💾 Cập nhật Team' : '💾 Lưu Team')}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          style={{
            padding: '0.7rem 1rem',
            marginBottom: '1rem',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: statusMsg.type === 'success' ? 'var(--strength-bg)' : 'var(--weakness-bg)',
            border: `1px solid ${statusMsg.type === 'success' ? 'var(--strength-border)' : 'var(--weakness-border)'}`,
            color: statusMsg.type === 'success' ? 'var(--strength-text)' : 'var(--weakness-text)',
            fontWeight: 600,
            fontSize: '0.86rem'
          }}
        >
          {statusMsg.type === 'success' ? '✓ ' : '⚠️ '}
          {statusMsg.text}
        </div>
      )}

      {/* Team Name & Notes */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.85rem', marginBottom: '1.25rem' }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
            Tên đội hình ({members.length}/6 Pokémon)
          </label>
          <input
            type="text"
            className="poke-input"
            style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px' }}
            value={teamName}
            onChange={e => onTeamNameChange(e.target.value)}
            placeholder="VD: Gen 3 TSS Balance..."
          />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
            Ghi chú chiến thuật đội hình (không bắt buộc)
          </label>
          <input
            type="text"
            className="poke-input"
            style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px' }}
            value={teamNotes}
            onChange={e => onTeamNotesChange(e.target.value)}
            placeholder="VD: Lead Zapdos + Snorlax Curse..."
          />
        </div>
      </div>

      {/* 6 Team Slots Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.85rem', marginBottom: '1.25rem' }}>
        {Array.from({ length: 6 }, (_, idx) => {
          const member = members[idx];
          if (!member) {
            return (
              <div
                key={`empty-${idx}`}
                style={{
                  border: '1px dashed var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--text-muted)',
                  minHeight: '148px',
                  fontSize: '0.82rem'
                }}
              >
                <div style={{ fontWeight: 700 }}>Slot #{idx + 1} trống</div>
                <div style={{ fontSize: '0.75rem', marginTop: '4px', textAlign: 'center' }}>
                  Chọn Pokémon & nhấn "+ Thêm vào Team" ở trình chỉnh sửa bên trên
                </div>
              </div>
            );
          }

          return (
            <div
              key={`${member.pokemonId}-${idx}`}
              style={{
                backgroundColor: 'var(--well-bg)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                padding: '0.85rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <img
                  src={member.artworkUrl || `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${member.speciesId}.png`}
                  alt={member.displayName}
                  style={{ width: '48px', height: '48px', objectFit: 'contain' }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    #{idx + 1} {member.nickname ? `${member.nickname} (${member.displayName})` : member.displayName}
                  </div>
                  <div style={{ display: 'flex', gap: '4px', marginTop: '2px', flexWrap: 'wrap' }}>
                    {member.types.map(t => (
                      <span key={t} className={`poke-type-badge badge-${t.toLowerCase()}`} style={{ fontSize: '0.62rem', padding: '1px 6px' }}>
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                {generation >= 2 && (
                  <div><strong>Item:</strong> {member.itemSlug ? (itemNameMap.get(member.itemSlug) || member.itemSlug) : 'None'}</div>
                )}
                {generation === 3 && (
                  <div>
                    <strong>Ability:</strong> {member.abilitySlug ? (abilNameMap.get(member.abilitySlug) || member.abilitySlug) : '—'} • <strong>Nature:</strong> {member.nature || 'Serious'}
                  </div>
                )}
              </div>

              <div style={{ fontSize: '0.76rem', color: 'var(--text-main)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 6px' }}>
                {member.moves.slice(0, 4).map((mv, mIdx) => (
                  <div key={`${mv}-${mIdx}`} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    • {moveNameMap.get(mv) || mv}
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '0.4rem', marginTop: 'auto', paddingTop: '0.4rem', borderTop: '1px dashed var(--border-color)' }}>
                <button
                  type="button"
                  className="poke-btn poke-btn-secondary poke-btn-sm"
                  style={{ flex: 1, padding: '3px 6px', fontSize: '0.75rem' }}
                  onClick={() => onEditSlotInBuilder(idx, member)}
                >
                  ✏️ Sửa
                </button>
                <button
                  type="button"
                  className="poke-btn poke-btn-sm"
                  style={{ padding: '3px 8px', fontSize: '0.75rem', backgroundColor: 'var(--weakness-bg)', color: 'var(--weakness-text)', border: '1px solid var(--weakness-border)' }}
                  onClick={() => handleRemoveSlot(idx)}
                >
                  Xóa
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Team Synergy Overview */}
      {members.length > 0 && teamTypeAnalysis.length > 0 && (
        <div style={{ backgroundColor: 'var(--well-bg)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', marginBottom: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: '0.45rem', textTransform: 'uppercase' }}>
            ⚖️ Phân tích khắc hệ đội hình (Gen {generation} Type Chart)
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.76rem' }}>
            {teamTypeAnalysis.map(item => (
              <span
                key={item.type}
                style={{
                  padding: '3px 8px',
                  borderRadius: '6px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--card-bg)',
                  color: 'var(--text-main)'
                }}
              >
                <strong>{item.type}:</strong>{' '}
                {item.weakCount >= 2 && <span style={{ color: 'var(--weakness-text)' }}>{item.weakCount} yếu</span>}
                {item.weakCount >= 2 && item.resistCount >= 2 && ' / '}
                {item.resistCount >= 2 && <span style={{ color: 'var(--strength-text)' }}>{item.resistCount} kháng</span>}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Saved Teams List */}
      <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)' }}>
            📂 Đội hình đã lưu ({savedTeams.length})
          </h3>
          {loadingTeams && <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Đang tải...</span>}
        </div>

        {savedTeams.length === 0 ? (
          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Chưa có đội hình nào được lưu. Thêm Pokémon vào các slot phía trên rồi bấm "Lưu Team".
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.75rem' }}>
            {savedTeams.map(t => (
              <div
                key={t.id}
                style={{
                  padding: '0.75rem 0.9rem',
                  borderRadius: 'var(--radius-md)',
                  border: editingTeamId === t.id ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                  backgroundColor: 'var(--card-bg)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                  <strong style={{ fontSize: '0.9rem', color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {t.name}
                  </strong>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '2px 6px', borderRadius: '4px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)' }}>
                    {t.formatCode.toUpperCase()}
                  </span>
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                  {t.members.length} Pokémon: {t.members.map(m => m.displayName).join(', ')}
                </div>
                <div style={{ display: 'flex', gap: '0.4rem', marginTop: 'auto' }}>
                  <button
                    type="button"
                    className="poke-btn poke-btn-secondary poke-btn-sm"
                    style={{ flex: 1, fontSize: '0.75rem', padding: '3px 8px' }}
                    onClick={() => handleLoadTeam(t)}
                  >
                    Tải Team
                  </button>
                  <button
                    type="button"
                    className="poke-btn poke-btn-sm"
                    style={{ fontSize: '0.75rem', padding: '3px 8px', backgroundColor: 'var(--weakness-bg)', color: 'var(--weakness-text)', border: '1px solid var(--weakness-border)' }}
                    onClick={() => void handleDeleteTeam(t)}
                  >
                    Xóa
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Showdown Export Modal */}
      {exportOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'var(--modal-overlay)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1200,
            padding: '1rem'
          }}
          onClick={e => { if (e.target === e.currentTarget) setExportOpen(false); }}
        >
          <div className="poke-card" style={{ maxWidth: '640px', width: '100%', padding: '1.5rem', backgroundColor: 'var(--modal-bg)', borderRadius: 'var(--radius-lg)' }}>
            <h3 style={{ margin: '0 0 0.75rem', color: 'var(--text-main)' }}>📋 Xuất đội hình dạng văn bản (Showdown Format)</h3>
            <textarea
              readOnly
              rows={14}
              className="poke-input"
              style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', fontFamily: 'monospace', fontSize: '0.82rem' }}
              value={exportedText}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '1rem' }}>
              <button type="button" className="poke-btn poke-btn-secondary" onClick={() => setExportOpen(false)}>
                Đóng
              </button>
              <button
                type="button"
                className="poke-btn poke-btn-primary"
                onClick={() => {
                  void navigator.clipboard.writeText(exportedText);
                  setCopied(true);
                }}
              >
                {copied ? '✓ Đã sao chép!' : 'Sao chép văn bản'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
