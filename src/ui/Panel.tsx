import { useRef, useState } from 'react';
import { BIOME_ORDER, BIOMES } from '../engine/config/biomes';
import type { HeightBrushMode } from '../engine/editor/scene-document';
import type { BiomeId } from '../engine/types';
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

const BRUSH_MODES: { id: HeightBrushMode; label: string }[] = [
  { id: 'raise', label: '抬升' },
  { id: 'lower', label: '降低' },
  { id: 'flatten', label: '压平' },
  { id: 'smooth', label: '平滑' },
];

export function Panel({ facade, snap }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [customName, setCustomName] = useState('我的场景');
  const [customBase, setCustomBase] = useState<BiomeId>('plains');
  const fileRef = useRef<HTMLInputElement>(null);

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

  const onExport = (): void => {
    const json = facade.exportSceneDoc();
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${snap.sceneId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onImportFile = (file: File | undefined): void => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      if (!facade.importSceneDoc(text)) {
        window.alert('导入失败：JSON 格式无效');
      }
    };
    reader.readAsText(file);
  };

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
              className={`chip${snap.sceneId === id ? ' active' : ''}`}
              disabled={snap.loadingBiome}
              onClick={() => facade.setBiome(id)}
            >
              {BIOMES[id].name}
            </button>
          ))}
        </div>
        {snap.customScenes.length > 0 && (
          <div className="chips chips--wrap" style={{ marginTop: 8 }}>
            {snap.customScenes.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`chip${snap.sceneId === s.id ? ' active' : ''}`}
                disabled={snap.loadingBiome}
                onClick={() => facade.setScene(s.id)}
                title={`基底：${BIOMES[s.baseBiome].name}`}
              >
                {s.name}
              </button>
            ))}
          </div>
        )}
        {snap.loadingBiome && <div className="loading-hint">群系加载中…</div>}
      </div>

      <div className="section">
        <div className="label">
          <span>场景绘制</span>
          <b>{snap.editorMode ? '编辑中' : '关闭'}</b>
        </div>
        <div className="chips">
          <button
            type="button"
            className={`chip${snap.editorMode ? ' active' : ''}`}
            onClick={() => facade.setEditorMode(!snap.editorMode)}
          >
            {snap.editorMode ? '退出编辑' : '进入编辑'}
          </button>
        </div>

        {snap.editorMode && (
          <>
            <div className="label" style={{ marginTop: 10 }}>
              <span>工具</span>
              <b>
                {snap.editorTool === 'height'
                  ? '高度'
                  : snap.editorTool === 'river'
                    ? '河道'
                    : '树木'}
              </b>
            </div>
            <div className="chips">
              <button
                type="button"
                className={`chip${snap.editorTool === 'height' ? ' active' : ''}`}
                onClick={() => facade.setEditorTool('height')}
              >
                高度
              </button>
              <button
                type="button"
                className={`chip${snap.editorTool === 'river' ? ' active' : ''}`}
                onClick={() => facade.setEditorTool('river')}
              >
                河道
              </button>
              <button
                type="button"
                className={`chip${snap.editorTool === 'tree' ? ' active' : ''}`}
                onClick={() => facade.setEditorTool('tree')}
              >
                树木
              </button>
            </div>

            {snap.editorTool === 'height' && (
              <>
                <div className="label">
                  <span>笔刷模式</span>
                  <b>{BRUSH_MODES.find((m) => m.id === snap.editorBrushMode)?.label}</b>
                </div>
                <div className="chips">
                  {BRUSH_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`chip${snap.editorBrushMode === m.id ? ' active' : ''}`}
                      onClick={() => facade.setEditorBrush({ mode: m.id })}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <div className="label">
                  <span>半径</span>
                  <b>{Math.round(snap.editorBrushRadius)}</b>
                </div>
                <input
                  type="range"
                  min={3}
                  max={40}
                  step={1}
                  value={snap.editorBrushRadius}
                  onChange={(e) =>
                    facade.setEditorBrush({ radius: parseFloat(e.target.value) })
                  }
                />
                <div className="label">
                  <span>强度</span>
                  <b>{snap.editorBrushStrength.toFixed(2)}</b>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={2}
                  step={0.05}
                  value={snap.editorBrushStrength}
                  onChange={(e) =>
                    facade.setEditorBrush({ strength: parseFloat(e.target.value) })
                  }
                />
              </>
            )}

            {snap.editorTool === 'river' && (
              <div className="chips" style={{ marginTop: 8 }}>
                <button type="button" className="chip" onClick={() => facade.newRiverStroke()}>
                  新河折线
                </button>
              </div>
            )}

            <div className="chips" style={{ marginTop: 10 }}>
              <button type="button" className="chip" onClick={() => facade.resetSceneOverlays()}>
                重置覆盖层
              </button>
              <button type="button" className="chip" onClick={onExport}>
                导出 JSON
              </button>
              <button type="button" className="chip" onClick={() => fileRef.current?.click()}>
                导入 JSON
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                onImportFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </>
        )}

        <div className="label" style={{ marginTop: 12 }}>
          <span>新建自定义场景</span>
        </div>
        <input
          className="panel-text"
          type="text"
          value={customName}
          onChange={(e) => setCustomName(e.target.value)}
          placeholder="场景名称"
        />
        <select
          className="panel-select"
          value={customBase}
          onChange={(e) => setCustomBase(e.target.value as BiomeId)}
        >
          {BIOME_ORDER.map((id) => (
            <option key={id} value={id}>
              {BIOMES[id].name}
            </option>
          ))}
        </select>
        <div className="chips" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="chip"
            disabled={snap.loadingBiome}
            onClick={() => facade.createCustomScene(customName.trim() || '自定义场景', customBase)}
          >
            基于模板创建
          </button>
          {snap.customScenes.some((s) => s.id === snap.sceneId) && (
            <button
              type="button"
              className="chip chip--danger"
              onClick={() => {
                if (window.confirm('删除当前自定义场景？')) {
                  facade.deleteCustomScene(snap.sceneId);
                }
              }}
            >
              删除当前
            </button>
          )}
        </div>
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
        {snap.editorMode ? (
          <>
            编辑：左键绘制 · 右键降低/删点
            <br />
            河道：点击加点 · <kbd>N</kbd> 新河 · Shift+拖擦树
            <br />
            WASD 移动 · 滚轮调镜头（左键不转视角）
          </>
        ) : (
          <>
            <kbd>WASD</kbd> 移动 · <kbd>QE</kbd> 平移 · <kbd>Shift</kbd> 加速
            <br />
            <kbd>Space</kbd> 跳跃 · <kbd>J</kbd> 攻击 · <kbd>R</kbd> 回村
            <br />
            <kbd>F</kbd> 交互 · <kbd>H</kbd> 用药 · 水井存档
            <br />
            鼠标拖拽转向 · 滚轮调镜头
          </>
        )}
      </div>
    </aside>
  );
}
