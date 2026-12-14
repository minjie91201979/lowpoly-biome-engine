import { useState, type CSSProperties } from 'react';
import {
  RARITIES,
  formatAffix,
  rarityOfItem,
  type AffixId,
  type RarityId,
} from '../engine/config/affixes';
import {
  GEAR_BY_ID,
  GEAR_BY_ITEM,
  computeGearBonuses,
  gearAffixLines,
  summarizeBonuses,
  type GearBonuses,
  type GearDef,
  type GearSlot,
} from '../engine/config/gear';
import { iconForItem } from '../engine/config/icons';
import type { ItemId } from '../engine/config/items';
import { CLASS_META } from '../engine/config/skills';
import type { GameFacade } from '../engine/GameFacade';
import type { HudSnapshot, HudInventoryItem } from '../engine/types';

interface Props {
  snap: HudSnapshot;
  facade: GameFacade;
}

type Category = 'all' | 'gear' | 'material' | 'consumable';

const SLOTS: { id: GearSlot; label: string }[] = [
  { id: 'weapon', label: '武器' },
  { id: 'armor', label: '护甲' },
  { id: 'trinket', label: '饰品' },
];

const TABS: { id: Category; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'gear', label: '装备' },
  { id: 'material', label: '材料' },
  { id: 'consumable', label: '消耗品' },
];

const GRID_CELLS = 30;
const BONUS_KEYS: AffixId[] = [
  'damageAdd',
  'damagePct',
  'maxHpAdd',
  'critAdd',
  'speedAdd',
  'lifesteal',
  'attackSpeed',
  'armorAdd',
];

function categoryOf(id: ItemId): Category {
  if (GEAR_BY_ITEM[id]) return 'gear';
  if (id === 'potion_hp') return 'consumable';
  return 'material';
}

function rarityRank(it: HudInventoryItem): number {
  const gear = GEAR_BY_ITEM[it.id];
  return RARITIES[rarityOfItem(it.id, gear?.rarity)].order;
}

function rarityVars(rarity: RarityId): CSSProperties {
  return {
    '--rarity': RARITIES[rarity].color,
    '--rarity-glow': RARITIES[rarity].glow,
  } as CSSProperties;
}

function bonusDiff(current: GearBonuses, next: GearBonuses): string[] {
  return BONUS_KEYS.filter((k) => Math.abs(next[k] - current[k]) > 1e-6).map((k) =>
    formatAffix(k, next[k] - current[k]),
  );
}

export function Backpack({ snap, facade }: Props) {
  const [tab, setTab] = useState<Category>('all');
  const [selected, setSelected] = useState<ItemId | null>(null);

  if (!snap.backpackOpen) return null;

  const meta = CLASS_META[snap.weaponClass];
  const allItems = [...snap.inventoryItems].sort((a, b) => {
    const diff = rarityRank(b) - rarityRank(a);
    return diff !== 0 ? diff : a.name.localeCompare(b.name);
  });
  const items = tab === 'all' ? allItems : allItems.filter((it) => categoryOf(it.id) === tab);
  const selectedItem = allItems.find((it) => it.id === selected) ?? null;
  const selectedGear = selected ? GEAR_BY_ITEM[selected] : undefined;
  const isEquipped = selectedGear ? snap.equippedGear.includes(selectedGear.id) : false;

  const currentBonuses = computeGearBonuses(snap.equippedGear);
  let preview: string[] = [];
  if (selectedGear && !isEquipped) {
    const withoutSlot = snap.equippedGear.filter((id) => {
      const g = GEAR_BY_ID[id];
      return !g || g.slot !== selectedGear.slot || selectedGear.slot === 'trinket';
    });
    // 饰品可并存，不替换；武器/护甲同槽替换
    const hypothetical =
      selectedGear.slot === 'trinket'
        ? [...snap.equippedGear, selectedGear.id]
        : [...withoutSlot, selectedGear.id];
    preview = bonusDiff(currentBonuses, computeGearBonuses(hypothetical));
  }

  const equipIcon = (g: GearDef) => (
    <img className="bp-icon" src={iconForItem(g.item)} alt={g.name} draggable={false} />
  );

  return (
    <div className="backpack-mask" onMouseDown={(e) => e.stopPropagation()}>
      <div className="backpack">
        <div className="bp-head">
          <div>
            <h2>背包</h2>
            <p className="muted">
              当前职业{' '}
              <b style={{ color: meta.color }}>
                {snap.className}
              </b>{' '}
              · {snap.weaponName} · {snap.basicName}（J）
            </p>
          </div>
          <button className="bp-close" type="button" onClick={() => facade.toggleBackpack()}>
            关闭 (B)
          </button>
        </div>

        <div className="bp-tabs">
          {TABS.map((t) => (
            <button
              type="button"
              key={t.id}
              className={tab === t.id ? 'active' : ''}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
          <span className="bp-count">共 {allItems.length} 类物品</span>
        </div>

        <div className="bp-body">
          <section className="bp-items">
            <div className="bp-grid">
              {items.map((it) => {
                const gear = GEAR_BY_ITEM[it.id];
                const rarity = rarityOfItem(it.id, gear?.rarity);
                const equipped = gear ? snap.equippedGear.includes(gear.id) : false;
                return (
                  <button
                    type="button"
                    key={it.id}
                    className={`bp-cell${selected === it.id ? ' selected' : ''}${equipped ? ' equipped' : ''}`}
                    style={rarityVars(rarity)}
                    title={`${it.name}${gear ? `（${RARITIES[rarity].name}）` : ''} · 点击查看 / 双击装备`}
                    onClick={() => setSelected(it.id)}
                    onDoubleClick={() => gear && facade.equipGearById(gear.id)}
                  >
                    <img src={iconForItem(it.id)} alt={it.name} draggable={false} />
                    {it.count > 1 && <span className="bp-qty">{it.count}</span>}
                    {equipped && <span className="bp-on">已装备</span>}
                    <span className="bp-name">{it.name}</span>
                  </button>
                );
              })}
              {Array.from({ length: Math.max(0, GRID_CELLS - items.length) }, (_, i) => (
                <div className="bp-cell empty" key={`empty-${i}`} aria-hidden="true" />
              ))}
            </div>
          </section>

          <aside className="bp-detail">
            <h3>详情</h3>
            {!selectedItem ? (
              <div className="bp-hint">
                <p>点击左侧格子查看物品详情。</p>
                <p>双击装备可快速穿戴，武器切换会同时更换职业与 K/L 技能。</p>
                <div className="bp-bonus-sum">
                  <b>当前属性</b>
                  <span>{summarizeBonuses(currentBonuses)}</span>
                </div>
              </div>
            ) : (
              <div className="bp-detail-card" style={rarityVars(rarityOfItem(selectedItem.id, selectedGear?.rarity))}>
                <div className="bp-detail-top">
                  <div className="bp-detail-icon">
                    <img src={iconForItem(selectedItem.id)} alt={selectedItem.name} draggable={false} />
                  </div>
                  <div>
                    <div className="bp-detail-name">{selectedItem.name}</div>
                    <div className="bp-rarity">{RARITIES[rarityOfItem(selectedItem.id, selectedGear?.rarity)].name}</div>
                    <div className="muted">
                      {selectedGear
                        ? `${SLOTS.find((s) => s.id === selectedGear.slot)?.label ?? ''}${selectedGear.weaponClass ? ` · ${CLASS_META[selectedGear.weaponClass].name}` : ''}`
                        : selectedItem.id === 'potion_hp'
                          ? '消耗品'
                          : '材料'}
                      {selectedItem.count > 1 ? ` · ×${selectedItem.count}` : ''}
                    </div>
                  </div>
                </div>

                {selectedGear && (
                  <div className="bp-affixes">
                    <b>属性词条</b>
                    {gearAffixLines(selectedGear).map((line, i) => (
                      <span key={i}>{line}</span>
                    ))}
                    {selectedGear.weaponClass && (
                      <span className="muted">
                        {CLASS_META[selectedGear.weaponClass].desc}
                      </span>
                    )}
                  </div>
                )}

                {preview.length > 0 && (
                  <div className="bp-preview">
                    <b>装备后变化</b>
                    {preview.map((line, i) => (
                      <span className={line.includes('-') ? 'down' : 'up'} key={i}>
                        {line}
                      </span>
                    ))}
                  </div>
                )}

                <div className="bp-detail-actions">
                  {selectedGear && (
                    <button
                      type="button"
                      disabled={isEquipped}
                      onClick={() => facade.equipGearById(selectedGear.id)}
                    >
                      {isEquipped ? '已装备' : '装备'}
                    </button>
                  )}
                  {isEquipped && selectedGear && (
                    <button type="button" onClick={() => facade.unequipGearById(selectedGear.id)}>
                      卸下
                    </button>
                  )}
                  {selectedItem.id === 'potion_hp' && (
                    <button type="button" onClick={() => facade.usePotion()}>
                      使用（回复 40）
                    </button>
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>

        <div className="bp-equipped">
          <b>已装备</b>
          <div className="bp-equipped-slots">
            {SLOTS.map((slot) => {
              const gears = snap.equippedGear
                .map((id) => GEAR_BY_ID[id])
                .filter((g): g is GearDef => !!g && g.slot === slot.id);
              return (
                <div className="bp-equipped-slot" key={slot.id}>
                  <span className="muted">{slot.label}</span>
                  {gears.length === 0 ? (
                    <span className="muted">—</span>
                  ) : (
                    gears.map((g) => (
                      <button
                        type="button"
                        key={g.id}
                        className="bp-mini-gear"
                        style={rarityVars(g.rarity)}
                        title={`${g.name} · ${RARITIES[g.rarity].name} · ${gearAffixLines(g).join(' / ')}`}
                        onClick={() => setSelected(g.item)}
                      >
                        {equipIcon(g)}
                        <span>{g.name}</span>
                      </button>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="bp-foot">
          <span>技能：{snap.skillBar.map((s) => `${s.key} ${s.name}`).join(' · ')}</span>
          <span className="muted">B / Esc 关闭 · 战斗中可随时换装</span>
        </div>
      </div>
    </div>
  );
}
