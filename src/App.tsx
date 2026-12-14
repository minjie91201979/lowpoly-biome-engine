import { useEffect, useMemo, useState } from 'react';
import { Game } from './engine/Game';
import type { HudSnapshot } from './engine/types';
import { ActionBar } from './ui/ActionBar';
import { Backpack } from './ui/Backpack';
import { CanvasHost } from './ui/CanvasHost';
import { Hud } from './ui/Hud';
import { InteractHud } from './ui/InteractHud';
import { Panel } from './ui/Panel';
import { SkillsPanel } from './ui/SkillsPanel';
import { SceneTitleBanner } from './ui/SceneTitleBanner';
import './ui/styles.css';

const EMPTY: HudSnapshot = {
  sceneId: 'village',
  biomeId: 'village',
  biomeName: '新手村',
  hp: 100,
  maxHp: 100,
  level: 1,
  exp: 0,
  expToNext: 20,
  mana: 80,
  maxMana: 80,
  skillPoints: 3,
  skillLevels: {},
  skillBarConfig: [],
  skillsOpen: false,
  masterTeaching: null,
  kills: 0,
  gold: 0,
  monsterCount: 0,
  animalCount: 14,
  birdCount: 12,
  fps: 0,
  time: 12,
  camHeight: 11,
  light: 1,
  fog: 0.006,
  animalSpeed: 1,
  birdSpeed: 1,
  defeated: false,
  loadingBiome: true,
  spawnDebug: null,
  flashLevel: 0,
  flashColor: '#ff2020',
  interactHint: null,
  interactDetail: null,
  interactConfirm: null,
  speechSpeaker: null,
  speechText: null,
  weaponTier: 0,
  weaponName: '村铁粗锻',
  weaponClass: 'warrior',
  className: '战士',
  basicName: '挥砍',
  skillBar: [],
  actionBar: [],
  backpackOpen: false,
  inventoryItems: [],
  equippedGear: [],
  gearSummary: '无装备',
  bonusLine: '无加成',
  bossHud: null,
  questLine: null,
  questList: [],
  itemSummary: '无材料',
  potions: 0,
  manaPotions: 0,
  channelProgress: null,
  skyMode: 'textured',
  editorMode: false,
  editorTool: 'height',
  editorBrushRadius: 12,
  editorBrushStrength: 0.55,
  editorBrushMode: 'raise',
  customScenes: [],
};

export default function App() {
  const game = useMemo(() => new Game(), []);
  const [snap, setSnap] = useState<HudSnapshot>(EMPTY);

  useEffect(() => game.facade.subscribeHud(setSnap), [game]);

  return (
    <div className="app">
      <CanvasHost game={game} />
      <Panel facade={game.facade} snap={snap} />
      <Hud snap={snap} />
      <ActionBar snap={snap} facade={game.facade} />
      <Backpack snap={snap} facade={game.facade} />
      <SkillsPanel snap={snap} facade={game.facade} />
      <InteractHud snap={snap} facade={game.facade} />
      <SceneTitleBanner
        biomeId={snap.biomeId}
        biomeName={snap.biomeName}
        loading={snap.loadingBiome}
      />
      <div
        className="flash"
        style={{ opacity: snap.flashLevel, background: snap.flashColor }}
      />
      {snap.defeated && (
        <div className="defeat">
          已倒下
          <small>按 R 回村歇息</small>
        </div>
      )}
      {snap.loadingBiome && (
        <div className="biome-loading" aria-live="polite">
          进入{snap.biomeName}场景…
        </div>
      )}
    </div>
  );
}
