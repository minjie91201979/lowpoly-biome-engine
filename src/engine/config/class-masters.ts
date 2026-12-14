/**
 * 职业师：新手村的三位授艺者。
 *
 * 规则：
 * - 初始玩家没有任何职业技能，只有「平砍」（战士近战扇形）与「基础法术」（法师奥术弹 / 游侠箭矢）。
 * - 每个职业师只教自己那一门职业技能。
 * - 学习（首次）必须在对应职业师处对话完成，且玩家等级需达到 skill.levelReq。
 * - 升级（Lv1→Lv5）同样回到职业师处，消耗技能点。
 */
import type { WeaponClass } from './skills';

export interface ClassMasterDef {
  id: string;
  /** NPC 身份键，与任务系统 NpcRole 对应 */
  role: 'master_warrior' | 'master_mage' | 'master_ranger';
  /** 姓名 */
  name: string;
  /** 头衔 */
  title: string;
  /** 所授职业 */
  cls: WeaponClass;
  /** 站位（世界坐标，村广场一带） */
  x: number;
  z: number;
  /** 站位朝向（弧度） */
  yaw: number;
  /** 袍子主色 */
  robe: number;
  /** 强调色（腰带/帽檐） */
  trim: number;
  /** 手持道具：sword | staff | bow */
  prop: 'sword' | 'staff' | 'bow';
  /** 闲聊台词 */
  lines: readonly string[];
  /** 无技能可授时的提示 */
  noMore: string;
  /** 等级不足提示模板（{lv} 为需求等级） */
  locked: string;
}

/** 三位职业师：村广场东北侧一排「演武台」 */
export const CLASS_MASTERS: readonly ClassMasterDef[] = [
  {
    id: 'master_warrior',
    role: 'master_warrior',
    name: '铁牛',
    title: '刀师',
    cls: 'warrior',
    x: -14,
    z: 18,
    yaw: 0.5,
    robe: 0x8a3f36,
    trim: 0xd8b464,
    prop: 'sword',
    lines: [
      '小子，抡刀要靠腰，不是靠胳膊。',
      '战场不跟你讲道理，活下来就是本事。',
      '我这把刀跟了我三十年，今天先借你看看。',
      '想学旋风斩？先把腰练直了再说。',
    ],
    noMore: '你身上的招式我都教完了，往雪山上走走吧。',
    locked: '你根基还太浅。等你到 {lv} 级，我再教你这一招。',
  },
  {
    id: 'master_mage',
    role: 'master_mage',
    name: '白芷',
    title: '术师',
    cls: 'mage',
    x: 0,
    z: 20,
    yaw: 0,
    robe: 0x3b4f8a,
    trim: 0x9fd0ff,
    prop: 'staff',
    lines: [
      '咒文要念得慢，火才烧得旺。',
      '别看火球简单，控火比点火难十倍。',
      '雪山上的寒气最养人，也最伤人。',
      '想学法术？先把 mana 喝明白了再来。',
    ],
    noMore: '我的法术你都学去了，剩下的靠你自己悟。',
    locked: '心气浮得很。等你到 {lv} 级，我再教你这一招。',
  },
  {
    id: 'master_ranger',
    role: 'master_ranger',
    name: '青翎',
    title: '猎手',
    cls: 'ranger',
    x: 14,
    z: 18,
    yaw: -0.5,
    robe: 0x3f6b46,
    trim: 0xcfe08a,
    prop: 'bow',
    lines: [
      '风告诉箭往哪儿走，你只管松手。',
      '峡谷里的沙蜥最难缠，得练耐心。',
      '弓弦别拉满，满了准头反而散。',
      '想学连珠箭？先把三箭中一箭练稳。',
    ],
    noMore: '你已经出师了，往雨林去吧，那儿的东西更毒。',
    locked: '手还抖呢。等你到 {lv} 级，我再教你这一招。',
  },
];

export const MASTER_BY_ROLE: Record<string, ClassMasterDef> = Object.fromEntries(
  CLASS_MASTERS.map((m) => [m.role, m]),
);

export const MASTER_BY_CLASS: Record<WeaponClass, ClassMasterDef> = {
  warrior: CLASS_MASTERS[0]!,
  mage: CLASS_MASTERS[1]!,
  ranger: CLASS_MASTERS[2]!,
};

export function masterOfRole(role: string): ClassMasterDef | undefined {
  return MASTER_BY_ROLE[role];
}
