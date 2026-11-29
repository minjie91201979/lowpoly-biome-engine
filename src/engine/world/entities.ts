/** 运行时实体类型（逻辑状态 + mesh 句柄） */
import type { Group, Mesh, Object3D, Vector3 } from 'three';
import type { AnimalKind } from '../types';

export interface LakeRuntime {
  x: number;
  z: number;
  r: number;
  floor: number;
}

export interface FishEntity {
  mesh: Group;
  cx: number;
  cz: number;
  radius: number;
  angle: number;
  speed: number;
  y: number;
  phase: number;
}

export interface ButterflyEntity {
  mesh: Group;
  cx: number;
  cz: number;
  radius: number;
  angle: number;
  speed: number;
  height: number;
  phase: number;
  wings: Array<{ pivot: Object3D; side: number }>;
}

export interface AnimalEntity {
  mesh: Group;
  kind: AnimalKind;
  target: Vector3;
  speed: number;
  wait: number;
  phase: number;
  stuck?: number;
  /** 企鹅编队 */
  flock?: boolean;
  isLeader?: boolean;
  penguinIndex?: number;
  homeX?: number;
  homeZ?: number;
  slotX?: number;
  slotZ?: number;
  wobble?: number;
  pace?: number;
  walk?: number;
  moving?: number;
  slipX?: number;
  slipZ?: number;
}

export interface BirdEntity {
  mesh: Group;
  cx: number;
  cz: number;
  radius: number;
  angle: number;
  height: number;
  speed: number;
  phase: number;
  wings: Array<{ pivot: Object3D; side: number }>;
}

export type WaterSurface = Mesh & {
  userData: { baseY: number; phase: number };
};

/** 玩家骨骼句柄：表现层绑定，系统层驱动 pose */
export interface PlayerRig {
  hips: Object3D;
  spine: Object3D;
  chest: Object3D;
  head: Object3D;
  thighL: Object3D;
  thighR: Object3D;
  shinL: Object3D;
  shinR: Object3D;
  upperArmL: Object3D;
  upperArmR: Object3D;
  forearmL: Object3D;
  forearmR: Object3D;
  handR: Object3D;
}
