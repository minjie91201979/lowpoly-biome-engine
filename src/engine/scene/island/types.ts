/** 海岛运行时 FX / 海洋生物 */
import type { BufferAttribute, Group, Mesh } from 'three';

/**
 * 整圈连续浪花带：shore* / n* 为闭合岸线采样，
 * 每帧沿法线整体外海→沙滩推进。
 */
export interface WaveFoamRuntime {
  mesh: Mesh;
  shoreX: Float32Array;
  shoreZ: Float32Array;
  nx: Float32Array;
  nz: Float32Array;
  count: number;
  phase: number;
  /** 外海→上滩行程（米） */
  travel: number;
  /** 浪带宽的一半（沿法线） */
  halfWidth: number;
  baseY: number;
  positions: BufferAttribute;
}

export interface MarineRuntime {
  mesh: Group;
  kind: 'shark' | 'turtle' | 'fish';
  cx: number;
  cz: number;
  radius: number;
  angle: number;
  speed: number;
  depth: number;
  bob: number;
}

export interface IslandFxState {
  waves: WaveFoamRuntime[];
  marine: MarineRuntime[];
  water: Mesh | null;
  campfire: Mesh | null;
  flag: Group | null;
}
