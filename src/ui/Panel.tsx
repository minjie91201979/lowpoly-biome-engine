import { useState } from 'react';
import { BIOME_ORDER, BIOMES } from '../engine/config/biomes';
import type { GameFacade } from '../engine/GameFacade';
import type { HudSnapshot } from '../engine/types';

interface Props {
  facade: GameFacade;
  snap: HudSnapshot;
}

function formatTime(t: number): string {
  const hh = Math.floor(t);
  const mm = Math.floor((t - hh) * 60);
  const period =
    t < 5 || t >= 20
      ? '夜晚'
      : t < 8
        ? '清晨'
        : t < 11
          ? '上午'
          : t < 15
            ? '正午'
            : t < 17.5
              ? '下午'
              : t < 20
                ? '黄昏'
                : '夜晚';
  return `${hh < 10 ? '0' : ''}${hh}:${mm < 10 ? '0' : ''}${mm} · ${period}`;
}

export function Panel({ facade, snap }: Props) {
  const [collapsed, setCollapsed] = useState(false);

  if (collapsed) {
    return (
      <button
        type="button"
        className="panel-tab"
        aria-label="展开控制面板"
        title="展开控制面板"
        onClick={() => setCollapsed(false)}
      >
        <span className="panel-tab__chevron">‹</span>
        <span className="panel-tab__label">面板</span>
      </button>
    );
  }

  return (
    <aside className="panel">
      <div className="title">
        <span className="dot" />
        生物群系探索
        <small>ENGINE</small>
        <button
          type="button"
          className="panel-collapse"
          aria-label="收起面板"
          title="收起面板"
          onClick={() => setCollapsed(true)}
        >
          ›
        </button>
      </div>
      <p className="subtitle">React + Vite + TS · 引擎模块化重构</p>

      <div className="section">
        <div className="label">
          <span>环境场景</span>
          <b>{snap.biomeName}</b>
        </div>
        <div className="chips">
          {BIOME_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              className={`chip${snap.biomeId === id ? ' active' : ''}`}
              disabled={snap.loadingBiome}
              onClick={() => facade.setBiome(id)}
            >
              {BIOMES[id].name}
            </button>
          ))}
        </div>
        {snap.loadingBiome && <div className="loading-hint">群系加载中…</div>}
      </div>

      <div className="section">
        <div className="label">
          <span>天空装饰</span>
          <b>{snap.skyMode === 'textured' ? '整图' : '程序化'}</b>
        </div>
        <div className="chips">
          <button
            type="button"
            className={`chip${snap.skyMode === 'textured' ? ' active' : ''}`}
            onClick={() => facade.setParam('skyMode', 'textured')}
          >
            整图天空
          </button>
          <button
            type="button"
            className={`chip${snap.skyMode === 'procedural' ? ' active' : ''}`}
            onClick={() => facade.setParam('skyMode', 'procedural')}
          >
            低面旧版
          </button>
        </div>
      </div>

      <div className="section">
        <div className="label">
          <span>镜头高度</span>
          <b>{Math.round(snap.camHeight)} m</b>
        </div>
        <input
          type="range"
          min={6}
          max={70}
          step={1}
          value={snap.camHeight}
          onChange={(e) => facade.setParam('camHeight', parseFloat(e.target.value))}
        />

        <div className="label">
          <span>时间周期</span>
          <b>{formatTime(snap.time)}</b>
        </div>
        <input
          type="range"
          min={0}
          max={24}
          step={0.1}
          value={snap.time}
          onChange={(e) => facade.setParam('time', parseFloat(e.target.value))}
        />

        <div className="label">
          <span>光照强度</span>
          <b>{snap.light.toFixed(2)}</b>
        </div>
        <input
          type="range"
          min={0.2}
          max={1.6}
          step={0.02}
          value={snap.light}
          onChange={(e) => facade.setParam('light', parseFloat(e.target.value))}
        />

        <div className="label">
          <span>雾效浓度</span>
          <b>{snap.fog.toFixed(3)}</b>
        </div>
        <input
          type="range"
          min={0.001}
          max={0.02}
          step={0.001}
          value={snap.fog}
          onChange={(e) => facade.setParam('fog', parseFloat(e.target.value))}
        />

        <div className="label">
          <span>动物数量</span>
          <b>{snap.animalCount}</b>
        </div>
        <input
          type="range"
          min={0}
          max={40}
          step={1}
          value={snap.animalCount}
          onChange={(e) => facade.setParam('animalCount', parseFloat(e.target.value))}
        />

        <div className="label">
          <span>动物速度</span>
          <b>{snap.animalSpeed.toFixed(2)}</b>
        </div>
        <input
          type="range"
          min={0.2}
          max={2.5}
          step={0.05}
          value={snap.animalSpeed}
          onChange={(e) => facade.setParam('animalSpeed', parseFloat(e.target.value))}
        />

        <div className="label">
          <span>飞鸟数量</span>
          <b>{snap.birdCount}</b>
        </div>
        <input
          type="range"
          min={0}
          max={40}
          step={1}
          value={snap.birdCount}
          onChange={(e) => facade.setParam('birdCount', parseFloat(e.target.value))}
        />

        <div className="label">
          <span>飞鸟速度</span>
          <b>{snap.birdSpeed.toFixed(2)}</b>
        </div>
        <input
          type="range"
          min={0.2}
          max={2.5}
          step={0.05}
          value={snap.birdSpeed}
          onChange={(e) => facade.setParam('birdSpeed', parseFloat(e.target.value))}
        />
      </div>

      <div className="hint">
        <kbd>WASD</kbd> 移动 · <kbd>QE</kbd> 平移 · <kbd>Shift</kbd> 加速
        <br />
        <kbd>Space</kbd> 跳跃 · <kbd>J</kbd> 攻击 · <kbd>R</kbd> 回村
        <br />
        <kbd>F</kbd> 交互 · <kbd>H</kbd> 用药 · 水井存档
        <br />
        鼠标拖拽转向 · 滚轮调镜头
      </div>
    </aside>
  );
}
