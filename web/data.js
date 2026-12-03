// マスターデータ（種族・精髄・モンスター・階層・古文書）
// ゲームバランスに関わる数値はここにまとめ、ゲームロジックには書かない。
// アプリ化（Capacitor / Electron）を見越して、JSON を fetch せず JS モジュールとして読み込む。

export const GAME_TITLE = '精髄の迷宮';
export const GAME_SUBTITLE = 'ESSENCE LABYRINTH';

// ------------------------------------------------------------------ 種族
// base: 初期ステータス / growth: レベルアップ時の成長率（Step 3 以降で使用）
export const RACES = {
  barbarian: {
    id: 'barbarian',
    name: 'バーバリアン',
    description: '筋力と耐久に優れた蛮族。魔法の素養はほとんどない。',
    base: { STR: 14, VIT: 13, AGI: 8, INT: 4, MAG: 3, MND: 7 },
    growth: { STR: 1.6, VIT: 1.5, AGI: 0.9, INT: 0.3, MAG: 0.2, MND: 0.7 },
    soulCapacity: 5, // 魂の器（精髄を吸収できる容量）
    passives: ['pain_resistance', 'heavy_build'],
    color: { skin: 0xc68a5e, cloth: 0x6b4a2e, hair: 0x3a2618, weapon: 0x9aa0a6 },
  },
};

// ------------------------------------------------------------------ 派生ステータスの計算式
// ステータスから HP などを求める係数。調整はここで行う。
export const FORMULA = {
  hpBase: 50, hpPerVIT: 6,
  staminaBase: 60, staminaPerVIT: 2, staminaPerAGI: 2,
  attackPerSTR: 1.6,
  moveSpeedBase: 4.0, moveSpeedPerAGI: 0.08,  // m/s
  dashMultiplier: 1.6,
  dashStaminaPerSec: 25,
  attackStamina: 14,
  attackCooldown: 0.45,                       // 秒
  attackRange: 2.4,                           // m
  attackArcDeg: 110,
  staminaRegenPerSec: 20,
  staminaRegenDelay: 0.7,
  flinchTime: 0.35,
  invulnTime: 0.5,
  hitStop: 0.06,
};

// ------------------------------------------------------------------ パッシブ効果
// 種族固有・精髄由来の常時効果。効果の数値もここで管理する。
export const PASSIVES = {
  pain_resistance: { name: '痛覚耐性', description: '被弾時の怯み時間が半分になる。', flinchMultiplier: 0.5 },
  heavy_build: { name: '重量級の体躯', description: '近接攻撃のダメージ +10%。', meleeDamageMultiplier: 1.1 },
  scavenger: { name: '漁り屋', description: '倒した敵の魔石が 1 個増える。', extraStones: 1 },
  swift_feet: { name: '俊足', description: '移動速度 +12%。', moveSpeedMultiplier: 1.12 },
  stone_skin: { name: '岩の皮膚', description: '受けるダメージ -15%。', damageTakenMultiplier: 0.85 },
};

// ------------------------------------------------------------------ アクティブスキル
// type: melee（前方への強攻撃） / stun（周囲の敵を動けなくする） / guard（被ダメージ軽減の強化）
export const MAX_SKILL_SLOTS = 4;
export const ACTIVE_SKILLS = {
  quick_stab: {
    name: '急所突き', short: '突き', description: '前方へ鋭く突き、通常攻撃の 2.4 倍のダメージを与える。',
    type: 'melee', cooldown: 6, staminaCost: 10, damageMultiplier: 2.4, range: 3.2, arcDeg: 40, color: 0x7ad35a,
  },
  feral_howl: {
    name: '獣の咆哮', short: '咆哮', description: '周囲 7m の敵を 2.5 秒間ひるませ、攻撃を中断させる。',
    type: 'stun', cooldown: 14, staminaCost: 15, radius: 7, stunTime: 2.5, color: 0x7fb6ff,
  },
  rock_guard: {
    name: '岩の構え', short: '岩', description: '6 秒間、受けるダメージを 65% 減らす。',
    type: 'guard', cooldown: 18, staminaCost: 0, duration: 6, damageTakenMultiplier: 0.35, color: 0xffb347,
  },
};

// ------------------------------------------------------------------ 精髄
// rank: 1〜9（数値が小さいほど高ランク） / cost: 魂の器の消費容量
export const ESSENCES = {
  essence_goblin: {
    id: 'essence_goblin',
    name: 'ゴブリンの精髄',
    rank: 9,
    cost: 1,
    statBonus: { AGI: 2, STR: 1 },
    passiveSkill: 'scavenger',
    activeSkill: 'quick_stab',
    color: 0x7ad35a,
  },
  essence_wolf: {
    id: 'essence_wolf',
    name: '刃狼の精髄',
    rank: 8,
    cost: 2,
    statBonus: { AGI: 4 },
    passiveSkill: 'swift_feet',
    activeSkill: 'feral_howl',
    color: 0x7fb6ff,
  },
  essence_golem: {
    id: 'essence_golem',
    name: 'ストーンゴーレムの精髄',
    rank: 7,
    cost: 3,
    statBonus: { VIT: 5, STR: 2 },
    passiveSkill: 'stone_skin',
    activeSkill: 'rock_guard',
    color: 0xffb347,
  },
};

// ------------------------------------------------------------------ モンスター
// grade: 魔物の等級（9 がいちばん弱く 1 がいちばん強い）。HP・攻撃力の基準になり、倒すと必ずこの等級の魔石を 1 個落とす
//   （古い固定マップの階層では、階層の gradeUp だけ等級が上がる）
// model: 体の型（humanoid 二足 / beast 四足 / golem 大型 / spirit 霊体 / worm 地を這う / tree 樹木）。look で色や装備を作り分ける
// drops: 精髄のドロップ率。精髄はまず落ちないレア（通常の魔物は 0.1〜1%）。亀裂の主（ボス）は BOSS.essenceChance で落とす
// ranged: 遠距離攻撃（弓・魔法）。physImmune: 通常攻撃が効かない霊体（精髄スキルなら効く）。lunge: 攻撃の瞬間に飛びかかる
// 固有名詞は一般的なファンタジーの名前にしている（原作にしかない名前は使わない）
export const GRADE_BASE = { 9: [30, 7], 8: [70, 12], 7: [150, 20], 6: [300, 32], 5: [560, 48], 4: [950, 66], 3: [1500, 90], 2: [2400, 125], 1: [4000, 170] };
function mon(id, name, grade, model, look, o = {}) {
  const [hp, atk] = GRADE_BASE[grade];
  return {
    id, name, grade, model, look,
    hp: Math.round(hp * (o.hp ?? 1)), attack: Math.round(atk * (o.atk ?? 1)), defense: o.defense ?? 0,
    speed: o.speed ?? 3.0, aggroRange: o.aggro ?? 11, attackRange: o.range ?? 1.6, windup: o.windup ?? 0.45,
    attackCooldown: o.cd ?? 1.2, radius: o.radius ?? 0.45, knockbackResist: o.kb ?? 0,
    ranged: o.ranged ?? null, lunge: !!o.lunge, physImmune: !!o.physImmune, human: !!o.human,
    drops: o.essence ? [{ essence: o.essence, chance: o.chance }] : [],
  };
}
// よく使う見た目
const GOBLIN = { skin: 0x6aa84f, cloth: 0x5b4636 };
const GNOME = { skin: 0xd9a77a, cloth: 0x5a6a3a, head: 'gnome', weapon: 'pick', size: 0.85 };
const GHOUL = { skin: 0x8c948a, cloth: 0x3f3a36, head: 'goblin', weapon: 'claw', hunch: 0.35, eye: 0xff5a4a };
const SKELETON = { skin: 0xe6e0cc, cloth: 0xd8d2be, head: 'skull', build: 0.8, eye: 0x7ff0ff };
const ORC = { skin: 0x6f7f3c, cloth: 0x4a3a2a, head: 'orc', weapon: 'club', size: 1.45, build: 1.15, eye: 0xff8a3a };
const ABYSS = { eye: 0xd06bff };   // 深淵の個体：暗い紫色で目が光る
const BOW = { ranged: { speed: 16, color: 0xd8c08a }, range: 9, windup: 0.8, cd: 2.0, aggro: 14 };
const MAGIC = { ranged: { speed: 11, color: 0xb07cff }, range: 9, windup: 1.0, cd: 2.4, aggro: 14 };

export const MONSTERS = {
  // ---- 第1層（基本は 9 等級・3〜4 体の群れ）
  goblin: mon('goblin', 'ゴブリン', 9, 'humanoid', GOBLIN, { essence: 'essence_goblin', chance: 0.01 }),
  wolf: mon('wolf', '刃狼', 9, 'beast', { fur: 0x8a909a, dark: 0x4a4f58, blade: 0xdfe6ee }, { hp: 1.3, atk: 1.25, defense: 1, speed: 5, aggro: 14, range: 1.9, windup: 0.35, cd: 1.0, radius: 0.55, kb: 0.2, lunge: true, essence: 'essence_wolf', chance: 0.005 }),
  gnome: mon('gnome', 'ノーム', 9, 'humanoid', GNOME, { hp: 1.1, speed: 2.6, defense: 1 }),
  ghoul: mon('ghoul', 'グール', 9, 'humanoid', GHOUL, { hp: 1.2, atk: 1.1, speed: 2.8 }),
  // 深淵の個体（特殊な条件で第1層に現れる 5 等級）
  abyss_goblin: mon('abyss_goblin', '深淵ゴブリン', 5, 'humanoid', { ...GOBLIN, ...ABYSS, skin: 0x3a2a4a, cloth: 0x1a1020, size: 1.15 }, { speed: 3.6 }),
  abyss_ghoul: mon('abyss_ghoul', '深淵グール', 5, 'humanoid', { ...GHOUL, ...ABYSS, skin: 0x40304a, size: 1.15 }, { speed: 3.4 }),
  abyss_gnome: mon('abyss_gnome', '深淵ノーム', 5, 'humanoid', { ...GNOME, ...ABYSS, skin: 0x5a3a6a, hat: 0x2a1030, size: 1.0 }, { speed: 3.0 }),
  abyss_wolf: mon('abyss_wolf', '深淵刃狼', 5, 'beast', { fur: 0x2a2236, dark: 0x16101e, blade: 0xb07cff, eye: 0xd06bff, size: 1.2 }, { speed: 5.6, aggro: 16, range: 2.1, windup: 0.35, cd: 0.9, radius: 0.65, kb: 0.5, lunge: true }),

  // ---- 第2層 獣の巣窟（東）
  giant_wolf: mon('giant_wolf', '巨大刃狼', 9, 'beast', { fur: 0x7a808a, dark: 0x40454e, blade: 0xdfe6ee, size: 1.4 }, { hp: 1.8, atk: 1.4, speed: 4.6, range: 2.3, windup: 0.4, cd: 1.1, radius: 0.75, kb: 0.4, lunge: true }),
  blood_wolf: mon('blood_wolf', '血刃狼', 9, 'beast', { fur: 0x7a3030, dark: 0x401818, blade: 0xff8a8a, eye: 0xff5a4a }, { hp: 1.4, atk: 1.5, speed: 5.4, range: 1.9, windup: 0.3, cd: 0.9, radius: 0.55, kb: 0.2, lunge: true }),
  wall_mole: mon('wall_mole', '壁モグラ', 9, 'beast', { fur: 0x6a5040, dark: 0x3a2a20, size: 0.7, tall: 0.5, long: 1.2, tail: false, fangs: true }, { speed: 3.4, radius: 0.45 }),
  mole_queen: mon('mole_queen', '壁モグラの女王', 9, 'beast', { fur: 0x8a6a50, dark: 0x4a3426, size: 1.2, tall: 0.55, long: 1.3, tail: false, fangs: true }, { hp: 2.2, atk: 1.3, speed: 2.6, radius: 0.75, kb: 0.5 }),
  moon_bear: mon('moon_bear', '月輪岩熊', 9, 'beast', { fur: 0x2a2a30, dark: 0x1a1a1e, size: 1.5, long: 0.85, tall: 1.1 }, { hp: 2.6, atk: 1.6, speed: 2.8, range: 2.4, windup: 0.6, cd: 1.5, radius: 0.9, kb: 0.7 }),
  horned_boar: mon('horned_boar', '角猪', 9, 'beast', { fur: 0x6a4a30, dark: 0x3a2818, size: 1.2, tall: 0.8, horns: 0xe8e0c8, tail: false }, { hp: 1.8, atk: 1.4, speed: 4.2, range: 2.0, windup: 0.5, radius: 0.7, kb: 0.6, lunge: true }),
  saber_tiger: mon('saber_tiger', 'サーベルタイガー', 8, 'beast', { fur: 0xc08a3a, dark: 0x5a3a18, size: 1.3, fangs: true }, { speed: 5.2, range: 2.2, windup: 0.35, cd: 1.0, radius: 0.75, kb: 0.4, lunge: true }),
  werewolf: mon('werewolf', 'ウェアウルフ', 8, 'humanoid', { skin: 0x5a5048, cloth: 0x3a3028, head: 'wolf', weapon: 'claw', size: 1.35, build: 1.1, eye: 0xffd24a }, { speed: 4.2, range: 1.9, windup: 0.4, cd: 1.0, radius: 0.6, kb: 0.4 }),

  // ---- 第2層 亡者の地（南）
  elder_ghoul: mon('elder_ghoul', 'エルダーグール', 9, 'humanoid', { ...GHOUL, skin: 0x6c7468, size: 1.15 }, { hp: 1.6, atk: 1.3, speed: 2.8 }),
  skeleton_warrior: mon('skeleton_warrior', 'スケルトン戦士', 9, 'humanoid', { ...SKELETON, weapon: 'sword', shield: 0x6a5a40 }, { hp: 1.1, defense: 2 }),
  skeleton_archer: mon('skeleton_archer', 'スケルトン弓兵', 9, 'humanoid', { ...SKELETON, weapon: 'bow' }, { hp: 0.9, ...BOW }),
  skeleton_mage: mon('skeleton_mage', 'スケルトンメイジ', 9, 'humanoid', { ...SKELETON, weapon: 'staff', cloth: 0x3a2a5a }, { hp: 0.8, ...MAGIC }),
  banshee: mon('banshee', 'バンシー', 9, 'spirit', { color: 0xb8c8e8, glow: 0xd8f0ff, style: 'cloak' }, { hp: 0.9, ...MAGIC, ranged: { speed: 10, color: 0xd8f0ff } }),
  death_fiend: mon('death_fiend', 'デスフィーンド', 8, 'humanoid', { skin: 0x3a3438, cloth: 0x1a1418, head: 'skull', weapon: 'claw', hunch: 0.2, eye: 0xff3a3a, size: 1.2 }, { speed: 3.8 }),
  chimera_wolf: mon('chimera_wolf', 'キメラウルフ', 8, 'beast', { fur: 0x6a5a7a, dark: 0x3a2a40, horns: 0x9a8a6a, size: 1.25, eye: 0x9aff6a }, { speed: 4.8, range: 2.0, windup: 0.35, radius: 0.65, kb: 0.3, lunge: true }),
  ghoul_lord: mon('ghoul_lord', 'グールロード', 8, 'humanoid', { ...GHOUL, skin: 0x5a6058, cloth: 0x2a1a2a, size: 1.35, eye: 0xff2a2a }, { hp: 1.3, speed: 3.0, radius: 0.55, kb: 0.4 }),
  dullahan: mon('dullahan', 'デュラハン', 7, 'humanoid', { skin: 0x2a2a30, cloth: 0x1a1a20, armor: 0x3a3a46, head: 'none', weapon: 'sword', size: 1.3, eye: 0x7ff0ff }, { speed: 3.4, range: 2.0, radius: 0.6, kb: 0.6, defense: 4 }),
  death_knight: mon('death_knight', 'デスナイト', 6, 'humanoid', { skin: 0x1a1a20, cloth: 0x101014, armor: 0x2a2a36, head: 'helm', weapon: 'sword', shield: 0x2a2a36, size: 1.4, eye: 0xff3a3a }, { speed: 3.2, range: 2.1, radius: 0.65, kb: 0.8, defense: 6 }),

  // ---- 第2層 岩の砂漠（西）
  fallen_gnome: mon('fallen_gnome', '堕落したノーム', 9, 'humanoid', { ...GNOME, skin: 0x8a6a5a, hat: 0x3a2a3a, eye: 0xff6a3a }, { hp: 1.2, atk: 1.2, speed: 2.8 }),
  kobold: mon('kobold', 'コボルド', 9, 'humanoid', { skin: 0x8a6a4a, cloth: 0x4a3a2a, head: 'wolf', weapon: 'club', size: 0.9 }, { speed: 3.2 }),
  kobold_shield: mon('kobold_shield', 'コボルド盾兵', 9, 'humanoid', { skin: 0x7a5a3a, cloth: 0x4a3a2a, head: 'wolf', weapon: 'club', shield: 0x8a7a5a, size: 0.95 }, { hp: 1.4, defense: 3, speed: 2.6 }),
  kobold_spear: mon('kobold_spear', 'コボルド槍兵', 9, 'humanoid', { skin: 0x9a7a5a, cloth: 0x5a4a3a, head: 'wolf', weapon: 'spear', size: 0.95 }, { range: 2.4, windup: 0.55 }),
  golem: mon('golem', 'ストーンゴーレム', 8, 'golem', {}, { hp: 1.4, atk: 1.35, defense: 5, speed: 1.7, aggro: 9, range: 2.2, windup: 0.9, cd: 2.0, radius: 0.85, kb: 0.8, essence: 'essence_golem', chance: 0.002 }),
  stone_soldier: mon('stone_soldier', '巨石兵', 8, 'golem', { stone: 0x9a8a6a, dark: 0x6a5a40, glow: 0x7ff0ff, size: 0.85 }, { hp: 1.2, defense: 4, speed: 2.2, range: 2.0, windup: 0.7, cd: 1.6, radius: 0.75, kb: 0.7 }),
  sandman: mon('sandman', 'サンドマン', 8, 'golem', { stone: 0xd8b878, dark: 0xb89858, glow: 0xffe08a, size: 0.8 }, { speed: 2.8, range: 1.9, windup: 0.6, radius: 0.7, kb: 0.5 }),
  sandworm: mon('sandworm', 'サンドワーム', 8, 'worm', {}, { hp: 1.3, speed: 3.6, range: 2.2, windup: 0.6, cd: 1.6, radius: 0.7, kb: 0.8 }),
  death_worm: mon('death_worm', 'デスワーム', 5, 'worm', { skin: 0x6a3a5a, dark: 0x3a1a30, mouth: 0x2a0a1a, size: 1.8, segs: 8 }, { speed: 4.0, aggro: 16, range: 3.2, windup: 0.7, cd: 1.8, radius: 1.2, kb: 1 }),

  // ---- 第2層 ゴブリンの森（北）
  goblin_sword: mon('goblin_sword', 'ゴブリン剣士', 9, 'humanoid', { ...GOBLIN, cloth: 0x4a4a5a, weapon: 'sword' }, { hp: 1.2, atk: 1.2 }),
  goblin_archer: mon('goblin_archer', 'ゴブリン弓兵', 9, 'humanoid', { ...GOBLIN, cloth: 0x3a5a3a, weapon: 'bow' }, { hp: 0.9, ...BOW }),
  hobgoblin: mon('hobgoblin', 'ホブゴブリン', 7, 'humanoid', { skin: 0x5a8a3a, cloth: 0x4a3a2a, weapon: 'club', size: 1.5, build: 1.2, eye: 0xff8a3a }, { speed: 3.2, range: 2.0, radius: 0.65, kb: 0.6 }),

  // ---- 第3層 魔女の森
  fairy: mon('fairy', 'フェアリー', 9, 'spirit', { color: 0xbfffd8, glow: 0x9affc8, style: 'fairy', size: 0.8 }, { hp: 0.7, speed: 4.4, ...MAGIC, ranged: { speed: 12, color: 0x9affc8 } }),
  wraith: mon('wraith', 'レイス', 9, 'spirit', { color: 0x6a7a9a, glow: 0x9ad8ff, style: 'cloak' }, { speed: 3.2, physImmune: true }),
  witch_lamp: mon('witch_lamp', 'ウィッチズランプ', 9, 'spirit', { style: 'lamp', glow: 0x9aff6a }, { hp: 0.8, speed: 2.4, ...MAGIC, ranged: { speed: 10, color: 0x9aff6a } }),
  woodman: mon('woodman', 'ウッドマン', 9, 'golem', { stone: 0x6a4a30, dark: 0x4a3420, glow: 0x9aff6a, size: 0.75 }, { hp: 1.5, speed: 2.2, range: 2.0, windup: 0.7, radius: 0.65, kb: 0.6 }),
  snake_tree: mon('snake_tree', '蛇樹', 8, 'tree', { bark: 0x4a3a2a, leaf: 0x2f5a2a, eye: 0x9aff3a }, { speed: 1.4, range: 2.6, windup: 0.6, radius: 0.7, kb: 1 }),
  root_eater: mon('root_eater', '根喰い', 8, 'beast', { fur: 0x5a4a3a, dark: 0x3a2a1a, tall: 0.6, long: 1.4, tail: false, fangs: true, eye: 0xffd24a }, { speed: 3.6, radius: 0.6, kb: 0.4 }),
  mutant_spirit: mon('mutant_spirit', '突然変異した下級精霊', 8, 'spirit', { style: 'wisp', color: 0xff9ad8, glow: 0xffd0f0 }, { speed: 3.8, ...MAGIC, ranged: { speed: 12, color: 0xff9ad8 } }),
  homunculus: mon('homunculus', 'ホムンクルス', 8, 'humanoid', { skin: 0xe8d0c8, cloth: 0xc8b0a8, head: 'skull', weapon: 'claw', eye: 0xff3a6a }, { speed: 3.6 }),
  owlbear: mon('owlbear', 'アウルベア', 8, 'beast', { fur: 0x7a6040, dark: 0x4a3a28, size: 1.45, long: 0.9, eye: 0xffb030, horns: 0xc8a060 }, { hp: 1.5, atk: 1.3, speed: 3.2, range: 2.3, windup: 0.55, radius: 0.85, kb: 0.7 }),
  dryad: mon('dryad', 'ドライアド', 8, 'humanoid', { skin: 0x8ac87a, cloth: 0x3a6a2a, head: 'hood', weapon: 'staff', magic: 0x9aff6a, eye: 0xffffff }, { ...MAGIC, ranged: { speed: 11, color: 0x9aff6a } }),
  half_troll: mon('half_troll', 'ハーフトロール', 7, 'humanoid', { skin: 0x6a7a5a, cloth: 0x4a3a2a, head: 'orc', weapon: 'club', size: 1.8, build: 1.3 }, { hp: 1.3, speed: 2.8, range: 2.4, windup: 0.6, radius: 0.8, kb: 0.8 }),
  cannibal_tree: mon('cannibal_tree', '人喰い樹', 7, 'tree', { bark: 0x3a2a20, leaf: 0x2a3a20, eye: 0xff3a2a, size: 1.4 }, { hp: 1.6, atk: 1.4, speed: 3.0, aggro: 22, range: 3.0, windup: 0.6, radius: 1.0, kb: 1 }),

  // ---- 第3層 オークの群落地
  orc_warrior: mon('orc_warrior', 'オーク戦士', 8, 'humanoid', ORC, { speed: 3.2, range: 2.0, radius: 0.6, kb: 0.4 }),
  orc_archer: mon('orc_archer', 'オーク弓兵', 8, 'humanoid', { ...ORC, weapon: 'bow', size: 1.35 }, { hp: 0.9, ...BOW }),
  orc_shaman: mon('orc_shaman', 'オーク呪術師', 8, 'humanoid', { ...ORC, weapon: 'staff', cloth: 0x5a2a4a, size: 1.35, magic: 0xff6a3a }, { hp: 0.9, ...MAGIC, ranged: { speed: 11, color: 0xff6a3a } }),
  orc_great: mon('orc_great', 'オーク大戦士', 7, 'humanoid', { ...ORC, armor: 0x5a4a3a, weapon: 'sword', size: 1.6 }, { speed: 3.0, range: 2.2, radius: 0.7, kb: 0.6, defense: 3 }),
  orc_hero: mon('orc_hero', 'オークヒーロー', 5, 'humanoid', { ...ORC, armor: 0x8a6a2a, weapon: 'sword', shield: 0x8a6a2a, size: 1.8, eye: 0xffd24a }, { speed: 3.4, range: 2.4, radius: 0.8, kb: 0.9, defense: 5 }),
  orc_lord: mon('orc_lord', 'オークロード', 2, 'humanoid', { ...ORC, skin: 0x4a5a2a, armor: 0x3a2a2a, weapon: 'sword', size: 2.2, build: 1.3, eye: 0xff2a2a }, { speed: 3.6, aggro: 18, range: 2.8, radius: 1.0, kb: 1, defense: 8 }),

  // ---- 略奪者（迷宮に入った冒険者を襲う人間。精髄も魔石も落とさない。RAIDERS を参照）
  raider_sword: mon('raider_sword', '略奪者（剣士）', 7, 'humanoid', { skin: 0xd8b090, cloth: 0x4a3a2a, armor: 0x5a4a38, head: 'hood', weapon: 'sword', eye: 0xffffff, build: 0.95 },
    { hp: 0.85, atk: 0.95, speed: 3.8, aggro: 16, range: 1.9, windup: 0.35, cd: 0.9, kb: 0.3, human: true }),
  raider_archer: mon('raider_archer', '略奪者（弓使い）', 7, 'humanoid', { skin: 0xc89870, cloth: 0x3a4a2a, head: 'hood', weapon: 'bow', eye: 0xffffff, build: 0.9 },
    { hp: 0.7, atk: 0.8, speed: 3.8, kb: 0.2, human: true, ...BOW, aggro: 18, range: 10 }),
  raider_dwarf: mon('raider_dwarf', 'ドワーフの略奪者', 7, 'humanoid', { skin: 0xc8906a, cloth: 0x5a3a2a, armor: 0x6a6a72, head: 'helm', weapon: 'club', weaponColor: 0x8a8a92, size: 0.85, build: 1.35, beard: 0x8a5a3a },
    { hp: 1.1, atk: 1.1, speed: 3.0, aggro: 14, range: 1.8, windup: 0.5, cd: 1.2, kb: 0.6, defense: 3, human: true }),
  raider_boss: mon('raider_boss', '略奪者の頭目', 6, 'humanoid', { skin: 0xd0a080, cloth: 0x2a1a1a, armor: 0x3a3a46, head: 'helm', weapon: 'sword', shield: 0x5a3a2a, size: 1.1, eye: 0xff6a3a },
    { hp: 0.9, atk: 0.9, speed: 3.6, aggro: 18, range: 2.0, windup: 0.4, cd: 1.0, kb: 0.6, defense: 4, human: true }),

  // ---- 第3層 石像の遺跡
  nameless_statue: mon('nameless_statue', '無名の石像', 7, 'golem', { stone: 0xa8a8a0, dark: 0x7a7a72, glow: null, headless: true }, { hp: 1.2, defense: 6, speed: 1.8, aggro: 8, range: 2.2, windup: 0.8, cd: 1.8, radius: 0.8, kb: 0.9 }),
};

// 亀裂の主（次元の亀裂にいるボス）。マップの X の場所に bossMonster が現れる。
// 通常の個体より強く大きく、魔石を多く落とし、essenceChance の確率で精髄を落とす
// ------------------------------------------------------------------ 敵の強さと戦い方
// hpMul / atkMul：すべての敵の HP・攻撃力の倍率
// windupJitter：攻撃の溜め時間のばらつき（±割合。タイミングを読みにくくする）
// trackDuringWindup：溜めの間も、この速さの割合で詰め寄ってくる（下がりながら振るだけでは逃げ切れない）
// engage / strikeStep / strikeReach：少し離れた所から溜め、攻撃の瞬間に踏み込んで斬る
// knockback / breakKnockback：普通に斬られたとき／体勢が崩れたときに押される強さ
// poise：体勢（最大 HP × ratio と、flat + 等級ごとに perGrade の大きいほう。大型は 1.6 倍）。削り切ると攻撃を中断してよろける。regen：毎秒の回復（最大値に対する割合）
// backpedal：プレイヤーが後ろへ下がるときの速さの倍率
export const ENEMY = {
  hpMul: 1.7, atkMul: 1.6,
  windupJitter: 0.35,
  trackDuringWindup: 0.6,
  engage: 1.3,              // 間合いのこれだけ外側から溜めを始め、攻撃の瞬間に踏み込んで斬る
  strikeStep: 7.5, strikeReach: 0.45,   // 踏み込みの速さ（m/s）。攻撃中（0.22 秒）に間合い + strikeReach まで来たら当たる
  knockback: 2.0, breakKnockback: 7,
  chaseSpeed: 1.2,          // 戦闘中（追いかけているとき）の速さの倍率
  poise: { ratio: 0.3, flat: 30, perGrade: 12, regen: 0.3, breakStagger: 0.8 },
  backpedal: 0.6,
};
// 戦い方（体の型・武器で決まる。等級が上がるほど回避・連撃が増える）
//  dodge：プレイヤーが斬りかかったとき、横・後ろへ跳んでかわす確率
//  combo：連撃の最大回数（溜めの短い追撃）
//  guard：盾で正面からの攻撃を防ぐ（ダメージ guard 倍・体勢が崩れない）。横や背後、攻撃の直後は防げない
//  charge：中距離から溜めて突進してくる
//  hitRun：攻撃したあと距離を取ってから、また攻めてくる
//  strafe：攻撃の合間に、プレイヤーの周りを回り込みながら隙をうかがう
//  kite：遠距離攻撃の敵は、近寄られると下がって間合いを取る
//  superArmor：攻撃の溜めを斬られても止まらない（大型）
export const AI_STYLES = {
  fighter: { dodge: 0.18, combo: 1, strafe: true },                       // 剣・棍棒を持つ人型
  shield: { dodge: 0.05, combo: 1, strafe: true, guard: 0.25 },           // 盾持ち
  archer: { dodge: 0.25, kite: true, strafe: true },                     // 弓・魔法
  beast: { dodge: 0.12, combo: 1, charge: true, hitRun: true, strafe: true },
  heavy: { superArmor: true, combo: 1 },                                  // ゴーレム・樹木など大型
  spirit: { dodge: 0.3, hitRun: true, strafe: true },
  worm: { charge: true, superArmor: true },
};
export function aiStyle(def) {
  const L = def.look ?? {};
  let base;
  if (def.ranged) base = AI_STYLES.archer;
  else if (def.model === 'beast') base = AI_STYLES.beast;
  else if (def.model === 'golem' || def.model === 'tree') base = AI_STYLES.heavy;
  else if (def.model === 'spirit') base = AI_STYLES.spirit;
  else if (def.model === 'worm') base = AI_STYLES.worm;
  else if (L.shield) base = AI_STYLES.shield;
  else base = AI_STYLES.fighter;
  const up = Math.max(0, 9 - (def.grade ?? 9));          // 等級が高いほど上手くなる
  return { ...base, dodge: Math.min(0.55, (base.dodge ?? 0) * (1 + up * 0.18) + (def.human ? 0.08 : 0)),
    combo: (base.combo ?? 0) + (up >= 3 ? 1 : 0) + (up >= 6 ? 1 : 0), superArmor: !!base.superArmor || def.knockbackResist >= 0.9 };
}

export const BOSS = { title: '亀裂の主', hp: 3.0, attack: 1.3, size: 1.4, gradeUp: 2, essenceChance: 0.33 };

// 魔石の等級（9 等級がいちばん下、1 等級がいちばん上）。price: 買取価格（ゴールド） / color: 見た目の色
export const STONE_GRADES = {
  9: { price: 10, color: 0x55c8ff },
  8: { price: 25, color: 0x5fe8b0 },
  7: { price: 60, color: 0x9be86a },
  6: { price: 140, color: 0xe8e15a },
  5: { price: 320, color: 0xffb347 },
  4: { price: 700, color: 0xff7a5a },
  3: { price: 1500, color: 0xff5aa8 },
  2: { price: 3200, color: 0xc77dff },
  1: { price: 7000, color: 0xffffff },
};

// ------------------------------------------------------------------ 時間（迷宮の開閉・階層閉鎖のサイクル）
// 地上ゲートは cycleDays 日ごとに開く。開放日（各周期の 1 日目）の 0:00〜gateOpenHours 時だけ入場できる。
// 地上から突入した瞬間を 0 時間とし、各階層の closeHours（第1層 168・第2層 240・第3層 360）に達すると、その階層にいる者は都市へ送還される。
export const TIME = {
  cycleDays: 30,          // 地上ゲートの周期（CYCLE_DAYS。35 などに変更可）
  gateOpenHours: 6,       // 開放日の入場フェイズ（GATE_OPEN_DURATION）：0:00〜6:00
  entryHour: 3,           // （テスト用の既定値。実際の入場時刻は都市で過ごした時間で決まる）
  // 開放日は都市でも時間が流れる（迷宮と同じ速さ）。閉門まで lateEntryHours 時間を切ってから入ると「閉門間際の入場」になり、
  // lateDarkChance の確率で第1層の暗黒地帯に降り立ってしまう（ふだんは暗黒地帯以外のランダムな場所に降り立つ）
  lateEntryHours: 1,
  lateDarkChance: 0.5,
  secondsPerDay: 300,     // ゲーム内の 1 日が実時間で何秒か（5 分）
  // closeHours を書いていない階層の閉鎖時間（深さ N から。第4層以降の仮の値）
  fallbackCloseHours: depth => (7 + 4 * (depth - 1)) * 24,
  campDays: 1,            // 野営 1 回で進む日数
  campHeal: 0.3,          // 野営で回復する HP の割合
  respawnPerDay: 2,       // 日付が変わるたびに湧く魔物の数（プレイヤーから離れた出現地点に）
  warnHours: 24,          // 閉鎖まで残りこの時間で警告表示
};

// ------------------------------------------------------------------ 階層
// 第1〜3層は突入ごとに地形が変わる（generator：mapgen.js の関数名。探索ごとの種から作るので、同じ探索中は同じ地形）。
// 第4層・次元の亀裂・試験用の階層は固定のマップ（map）。
// map / generator の文字：
//   # 壁 / . 床 / P 柱・木・岩・残骸（theme で見た目が変わる）/ C ライトクリスタル / K 安全地帯 / M 記念碑
//   S 到着地点 / N 下層への門 / U 上層への門 / R 次元の亀裂の候補地点 / B 亀裂から元の階層へ戻る門 / T 石碑 / ^ 罠
//   1〜4 第1層の東西南北の門（gates）/ m 魔物の群れ（種類は regions の地域ごと）
//   g w G X … 固定マップの魔物（monsterTable。X は亀裂の主）
// closeHours: 突入（0 時間）からこの時間で閉鎖され、その階層にいる生存者は地上へ送還される
// next / prev: 下層・上層への門の行き先（prev が 'via' なら、来たエリアへ戻る）
// regions: 地域ごとの設定 { name: 表示名, monsters: [[魔物 id, 重み, 'rare'?], ...], group: [最少, 最多], safe: 魔物が入れない }
//   sizes: [[[最少, 最多], 割合], ...] を書くと、出現地点ごとに群れの大きさをこの割合で選ぶ（集団・複数・単体を混ぜる）
// theme: 見た目（'crystal' 水晶の洞窟 / 'canyon' 峡谷 / 'dead' 亡者の地 / 'desert' 砂漠 / 'forest' 森 / 'pilgrim' 巡礼者の道 / 既定は石の回廊）
// lighting.mode: 'crystal'（クリスタルの周りだけ明るい）/ 'night'（夜。空に星明かり。sight が見通し m、moon が月明かりの強さ）/ 既定は松明
// isSpecialRift: 特殊な亀裂。timeMode が 'stopped'（中では時間が止まる）か 'surface'（地上と同じ時間が流れる）
export const TILE_SIZE = 4.0;
export const WALL_HEIGHT = 3.5;

export const FLOOR = { F1: 1, BEAST: 21, DEAD: 22, DESERT: 23, FOREST: 24, F3: 3, F4: 4 };
export const FLOORS = [
  {
    id: 1, depth: 1,
    name: '第1層 水晶の洞窟',
    closeHours: 168,
    generator: 'crystalCave', theme: 'crystal',
    randomStart: true,
    // 東西南北の腕の先の門。それぞれ第2層の別のエリアへつながる
    gates: {
      1: { target: 24, label: '北の門' },
      2: { target: 21, label: '東の門' },
      3: { target: 22, label: '南の門' },
      4: { target: 23, label: '西の門' },
    },
    // 地域ごとの出現法則
    //   pack: 群れで行動し、1 頭が気づくと群れ全体で襲ってくる。標的を囲い込むように回り込む
    //   roam: 単体で広く徘徊する（m） / link: 戦闘の気配を察すると、近くの同種が集まり、さらに別個体が次々と湧いて加わる
    //   assist: 戦闘が始まると、周囲（m）の魔物が種類を問わず巻き込まれて加わる（乱戦になりやすい）
    regions: {
      north: { name: '北部', monsters: [['goblin', 1]], group: [1, 2] },   // 単体か数匹。1 匹ずつおびき寄せやすい（初心者向けの狩場）
      east: { name: '東部', monsters: [['wolf', 1]], group: [3, 5], pack: true },   // 基本は群れ。囲い込んでくる（1層で最も危険）
      south: { name: '南部', monsters: [['ghoul', 1]], group: [1, 1], roam: 10, link: { radius: 18, reinforce: 3, interval: 6 } },
      west: { name: '西部', monsters: [['gnome', 1]], group: [1, 1], roam: 10, link: { radius: 18, reinforce: 3, interval: 6 } },
      center: { name: '中心部', monsters: [['goblin', 1], ['wolf', 1], ['ghoul', 1], ['gnome', 1]], group: [1, 2], assist: 10 },
      safe: { name: '記念碑の空洞（安全地帯）', monsters: [], safe: true },
      // 外周の暗黒地帯：数は少ないが、どの種類も単体でうろついている。暗くて近づくまで見えない
      dark: { name: '暗黒地帯', monsters: [['goblin', 1], ['wolf', 1], ['ghoul', 1], ['gnome', 1]], group: [1, 1], roam: 8 },
    },
    // 特殊な条件：深淵の侵食（まれに、5 等級の深淵の個体が各地に現れる）
    abyss: { chance: 0.03, monsters: { north: 'abyss_goblin', east: 'abyss_wolf', south: 'abyss_ghoul', west: 'abyss_gnome' } },
    lighting: { mode: 'crystal', ambient: 0x4a6aa8, ambientIntensity: 0.55, fog: 0x01030a, torchColor: 0xffa860,
      crystalColor: 0x7fd4ff, darkFog: 2.2, litFog: 44 },   // darkFog：松明なしの暗黒地帯での見通し（m）
  },
  // ---- 第2層：第1層で通った門の方角ごとに 4 つの独立したエリア（エリア間は行き来できない）
  {
    id: 21, depth: 2, area: '東',
    name: '第2層 獣の巣窟',
    description: '分岐が極めて多い複雑な峡谷。迷いやすい。',
    closeHours: 240,
    generator: 'canyon', theme: 'canyon',
    next: 3, prev: 1, riftPortalSpawnRate: 0.35,
    regions: {
      main: { name: '峡谷', sizes: [[[8, 12], 0.25], [[2, 4], 0.4], [[1, 1], 0.35]], monsters: [['giant_wolf', 2], ['blood_wolf', 2], ['wall_mole', 3], ['mole_queen', 0.5], ['moon_bear', 1], ['horned_boar', 2], ['saber_tiger', 1], ['werewolf', 1]] },
    },
    lighting: { mode: 'night', ambient: 0xa8b4d8, ambientIntensity: 2.6, fog: 0x1a2236, sight: 45, moon: 1.4, stars: true, torchColor: 0xffa860 },
  },
  {
    id: 22, depth: 2, area: '南',
    name: '第2層 亡者の地',
    description: 'ぬかるむ黒い大地と石造建築の残骸。罠はなく、ひたすら北へ進めば第3層への門がある。',
    closeHours: 240,
    generator: 'deadland', theme: 'dead',
    next: 3, prev: 1, riftPortalSpawnRate: 0.35,
    regions: {
      main: { name: '黒い湿原', sizes: [[[8, 12], 0.25], [[2, 4], 0.4], [[1, 1], 0.35]], monsters: [['ghoul', 3], ['elder_ghoul', 2], ['skeleton_warrior', 2], ['skeleton_archer', 1.5], ['skeleton_mage', 1], ['banshee', 1],
        ['death_fiend', 1], ['chimera_wolf', 1], ['ghoul_lord', 0.7], ['dullahan', 0.06, 'rare'], ['death_knight', 0.02, 'rare']] },
    },
    banshee: true,   // ときどきバンシーの泣き声が響く
    lighting: { mode: 'night', ambient: 0xb0b8cc, ambientIntensity: 3.4, fog: 0x262b36, sight: 38, moon: 1.7, stars: true, torchColor: 0xffa860 },
  },
  {
    id: 23, depth: 2, area: '西',
    name: '第2層 岩の砂漠',
    description: '足元の砂と熱い空気。松明に照らされた石造りの残骸が広がる。',
    closeHours: 240,
    generator: 'desert', theme: 'desert',
    next: 3, prev: 1, riftPortalSpawnRate: 0.35,
    regions: {
      main: { name: '砂漠', sizes: [[[8, 12], 0.25], [[2, 4], 0.4], [[1, 1], 0.35]], monsters: [['gnome', 3], ['fallen_gnome', 2], ['kobold', 2], ['kobold_shield', 1.5], ['kobold_spear', 1.5],
        ['golem', 0.8], ['stone_soldier', 0.8], ['sandman', 1], ['sandworm', 0.8], ['death_worm', 0.008, 'rare']] },
    },
    lighting: { mode: 'night', ambient: 0xd8bc90, ambientIntensity: 2.6, fog: 0x2a2218, sight: 50, moon: 1.4, stars: true, torches: true, torchColor: 0xffa860 },
  },
  {
    id: 24, depth: 2, area: '北',
    name: '第2層 ゴブリンの森',
    description: '星明かりで比較的明るい森。無数の罠。第3層への門は 8 つの石碑のどれか 1 つ（開くと残りはただの石塊になる）。',
    closeHours: 240,
    generator: 'forest', theme: 'forest',
    next: 3, prev: 1, riftPortalSpawnRate: 0.35,
    steles: true,
    trap: { damage: 0.15 },   // 罠を踏むと最大 HP の 15% のダメージ
    regions: {
      main: { name: '森', sizes: [[[8, 12], 0.25], [[2, 4], 0.4], [[1, 1], 0.35]], monsters: [['goblin', 4], ['goblin_sword', 2], ['goblin_archer', 2]] },
      outer: { name: '森の外周部', sizes: [[[8, 12], 0.25], [[2, 4], 0.4], [[1, 1], 0.35]], monsters: [['goblin', 4], ['goblin_sword', 2], ['goblin_archer', 2], ['hobgoblin', 1.2]] },
    },
    lighting: { mode: 'night', ambient: 0xb0c4e8, ambientIntensity: 3.0, fog: 0x1a2438, sight: 50, moon: 1.5, stars: true, torchColor: 0xffa860 },
  },
  // ---- 第3層：巡礼者の道（第2層のどのエリアから来ても合流する広い 1 つの階層）
  {
    id: 3, depth: 3,
    name: '第3層 巡礼者の道',
    closeHours: 360,
    generator: 'pilgrimRoad', theme: 'pilgrim',
    next: 4, prev: 'via',
    regions: {
      witch: { name: '魔女の森', sizes: [[[4, 7], 0.25], [[2, 3], 0.4], [[1, 1], 0.35]], monsters: [['fairy', 2], ['wraith', 2], ['witch_lamp', 2], ['woodman', 2], ['snake_tree', 1], ['root_eater', 1],
        ['mutant_spirit', 1], ['homunculus', 1], ['owlbear', 1], ['dryad', 1], ['half_troll', 0.5]], witchEye: true },
      hill: { name: '鋼岩の丘', sizes: [[[4, 7], 0.25], [[2, 3], 0.4], [[1, 1], 0.35]], monsters: [['owlbear', 1], ['woodman', 1], ['root_eater', 1], ['homunculus', 1]], silverOrbs: true },
      orc: { name: 'オークの群落地', sizes: [[[6, 10], 0.4], [[3, 5], 0.4], [[1, 1], 0.2]], monsters: [['orc_warrior', 4], ['orc_archer', 2], ['orc_shaman', 1.5], ['orc_great', 1]], orcTrigger: true },
      swamp: { name: '緑尾の湿地', sizes: [[[4, 7], 0.25], [[2, 3], 0.4], [[1, 1], 0.35]], monsters: [['root_eater', 2], ['snake_tree', 1], ['homunculus', 1], ['owlbear', 0.5]], slow: 0.7 },
      statue: { name: '石像の遺跡', sizes: [[[2, 3], 0.5], [[1, 1], 0.5]], monsters: [['nameless_statue', 1]] },
      road_w: { name: '巡礼者の街道', sizes: [[[4, 7], 0.25], [[2, 3], 0.4], [[1, 1], 0.35]], monsters: [['homunculus', 1], ['root_eater', 1], ['owlbear', 0.5]] },
      plain_nw: { name: '霧の平原', sizes: [[[4, 7], 0.25], [[2, 3], 0.4], [[1, 1], 0.35]], monsters: [['wraith', 1], ['fairy', 1], ['mutant_spirit', 1]] },
      battle_ne: { name: '古戦場', sizes: [[[4, 7], 0.25], [[2, 3], 0.4], [[1, 1], 0.35]], monsters: [['orc_warrior', 1], ['homunculus', 1], ['half_troll', 0.4]] },
      valley_se: { name: '枯れ谷', sizes: [[[4, 7], 0.25], [[2, 3], 0.4], [[1, 1], 0.35]], monsters: [['root_eater', 2], ['owlbear', 1]] },
      grass_sw: { name: '風の草原', sizes: [[[4, 7], 0.25], [[2, 3], 0.4], [[1, 1], 0.35]], monsters: [['fairy', 1], ['root_eater', 1]] },
      gate_n: { name: '北の巡礼門', sizes: [[[4, 7], 0.25], [[2, 3], 0.4], [[1, 1], 0.35]], monsters: [['woodman', 1], ['owlbear', 1], ['wraith', 1]] },
    },
    lighting: { mode: 'night', ambient: 0xc0cae8, ambientIntensity: 3.4, fog: 0x242e48, sight: 62, moon: 1.9, stars: true, torchColor: 0xffa860 },
  },
  {
    // 第4層（仮）：詳しい設定はこれから。上層への門は第3層へ
    id: 4, depth: 4,
    name: '第4層 天空の塔（仮）',
    next: null, prev: 3,
    nextPortalSpawnRate: 0, prevPortalSpawnRate: 0.6, riftPortalSpawnRate: 0,
    map: [
      '#################',
      '#S....#.....#..U#',
      '#.U...#..G..#...#',
      '#..P..#.....#.w.#',
      '##.####.P.###.###',
      '#.....w...g.....#',
      '#.G..#######..G.#',
      '#....#.....#....#',
      '##.###..w..###.##',
      '#....g..P..g....#',
      '#..w.........G..#',
      '#################',
    ],
    monsterTable: { g: 'goblin', w: 'wolf', G: 'golem' },
    gradeUp: 3,
    monsterScale: { hp: 2.7, attack: 2.1 },
    lighting: { ambient: 0x5a4f88, ambientIntensity: 2.2, fog: 0x07060c, torchColor: 0xb08cff },
  },
  {
    // 試験用の階層（ゲームの中からは行けない。自動テストで戦闘を確かめるのに使う）
    id: 99, depth: 2, test: true,
    name: '試練の間',
    next: null, prev: null,
    nextPortalSpawnRate: 0, prevPortalSpawnRate: 0, riftPortalSpawnRate: 0,
    map: [
      '###############',
      '#S.....#..w...#',
      '#......#......#',
      '#...P..#..P...#',
      '##.#####.###.##',
      '#..g...#...g..#',
      '#.............#',
      '#..w...#...G..#',
      '##.###.#.####.#',
      '#....#...#....#',
      '#....#.w.#....#',
      '#....G...#..g.#',
      '###############',
    ],
    monsterTable: { g: 'goblin', w: 'wolf', G: 'golem' },
    gradeUp: 1,
    monsterScale: { hp: 1.45, attack: 1.35 },
    lighting: { ambient: 0x4f7a5c, ambientIntensity: 2.4, fog: 0x060a07, torchColor: 0xc8ff9a },
  },
  {
    // 特殊な亀裂（隠しエリア）：第 2 層にまれに現れる。中では時間が止まり、閉鎖もしない
    id: 101, depth: 2,
    name: '次元の亀裂',
    isSpecialRift: true,
    timeMode: 'stopped',
    nextPortalSpawnRate: 0, prevPortalSpawnRate: 0, riftPortalSpawnRate: 0,
    map: [
      '###########',
      '#B...#...g#',
      '#....#....#',
      '#.w..P..w.#',
      '#.........#',
      '#.G..X..G.#',
      '###########',
    ],
    monsterTable: { g: 'goblin', w: 'wolf', G: 'golem', X: 'golem' },
    bossMonster: 'X',      // X の場所の魔物は「亀裂の主」（BOSS）
    gradeUp: 2,
    monsterScale: { hp: 2.2, attack: 1.8 },
    lighting: { ambient: 0x7a3a6a, ambientIntensity: 2.4, fog: 0x0c040a, torchColor: 0xff5ad8 },
  },
];
export const RIFT_FLOOR_ID = 101;

// ------------------------------------------------------------------ レベルと功績
// 功績を上げると経験値が入り、次のレベルに必要な量（expToNext）だけたまるとレベルが上がる。
// レベルが上がると、種族の成長率（RACES[].growth）× (レベル − 1) だけステータスが伸びる
export const LEVEL = { expToNext: lv => lv + 2, max: 50 };
export const FEAT_LOG = 30;
// 功績：exp は手に入る経験値。text の {name} などは game.js で置き換える
export const FEATS = {
  // once: true の功績は一生に 1 回だけ（save.featsDone に記録）
  firstKill: { exp: 1, text: '初めて{name}を倒した' },                       // 魔物の種類ごとに 1 回
  firstDescend: { exp: 1, text: '第{cycle}周期で最初に第{depth}層へ進んだ' },  // 周期ごと・深さ（3 層以降）ごとに 1 回
  newDepth: { exp: 1, text: '初めて第{depth}層に到達した' },                  // 生涯で深さごとに 1 回
  firstRift: { exp: 1, text: '初めて次元の亀裂に入った', once: true },
  survive: { exp: 1, text: '第{depth}層の閉鎖まで生き延びて帰還した', once: true },  // 第2層より深い所から閉鎖で帰還（一生に 1 回）
  abyss: { exp: 1, text: '深淵の魔物（{name}）を倒した', once: true },
  boss: { exp: 2, text: '{name}を倒した', once: true },                       // 亀裂の主
  orcHero: { exp: 3, text: 'オークヒーローを倒した', once: true },
  orcLord: { exp: 5, text: '災厄・オークロードを倒した', once: true },
};

// ------------------------------------------------------------------ 素材（魔物が落とす。拠点で売る・工房で使う）
export const MATERIALS = {
  crude_trinket: { name: '粗末な装身具', price: 6 },
  rusty_blade: { name: '錆びた刃物', price: 8 },
  beast_hide: { name: '獣の毛皮', price: 8 },
  beast_fang: { name: '獣の牙', price: 10 },
  animal_fat: { name: '獣脂', price: 5 },
  fine_hide: { name: '上質な毛皮', price: 28 },
  great_fang: { name: '大牙', price: 70 },
  bone_shard: { name: '骨片', price: 6 },
  cursed_cloth: { name: '呪われた布切れ', price: 24 },
  glow_moss: { name: '光苔', price: 9 },
  ore_chunk: { name: '鉱石のかけら', price: 12 },
  stone_core: { name: '石の核', price: 32 },
  sand_crystal: { name: '砂の結晶', price: 26 },
  shell_plate: { name: '甲殻', price: 36 },
  spirit_dust: { name: '霊の粉', price: 16 },
  spirit_shard: { name: '霊のかけら', price: 40 },
  tree_sap: { name: '樹液', price: 14 },
  hard_bark: { name: '硬い樹皮', price: 12 },
  orc_trophy: { name: 'オークの戦利品', price: 42 },
  raider_blade: { name: '略奪者の剣', price: 60 },
  raider_armor: { name: '略奪者の革鎧', price: 50 },
  veteran_blade: { name: '歴戦の鋼剣', price: 240, rare: 1 },        // 6〜5 等級の略奪者が落とす
  veteran_mail: { name: '歴戦の鎖帷子', price: 210, rare: 1 },
  master_blade: { name: '名工の魔剣', price: 900, rare: 2 },         // 4〜3 等級の略奪者が落とす
  master_armor: { name: '名工の重鎧', price: 780, rare: 2 },
  jeweled_ring: { name: '宝石の指輪', price: 320, rare: 1 },         // 略奪者が冒険者から奪い集めた宝飾品（売る）
  gold_emblem: { name: '黄金の紋章', price: 650, rare: 2 },
  ancient_orb: { name: '古代の宝珠', price: 1400, rare: 2 },
};
// 魔物ごとの素材の種類（ないものは体の型から決める）
const MAT_KIND = {
  goblin: 'goblin', goblin_sword: 'goblin', goblin_archer: 'goblin', hobgoblin: 'goblin', abyss_goblin: 'goblin', kobold: 'gnome', kobold_shield: 'gnome', kobold_spear: 'gnome',
  gnome: 'gnome', fallen_gnome: 'gnome', abyss_gnome: 'gnome',
  ghoul: 'undead', elder_ghoul: 'undead', ghoul_lord: 'undead', abyss_ghoul: 'undead', skeleton_warrior: 'undead', skeleton_archer: 'undead', skeleton_mage: 'undead',
  death_fiend: 'undead', dullahan: 'undead', death_knight: 'undead', homunculus: 'undead',
  sandman: 'sand', sandworm: 'worm', death_worm: 'worm', woodman: 'wood', snake_tree: 'wood', cannibal_tree: 'wood', dryad: 'wood',
  orc_warrior: 'orc', orc_archer: 'orc', orc_shaman: 'orc', orc_great: 'orc', orc_hero: 'orc', orc_lord: 'orc', half_troll: 'orc', werewolf: 'beast',
};
const MAT_BY_KIND = {
  goblin: [['crude_trinket', 0.3], ['rusty_blade', 0.15]],
  gnome: [['ore_chunk', 0.25], ['glow_moss', 0.25]],
  undead: [['bone_shard', 0.3], ['cursed_cloth', 0.08, 8]],
  beast: [['beast_hide', 0.3], ['beast_fang', 0.18], ['animal_fat', 0.3], ['fine_hide', 0.12, 8], ['great_fang', 0.1, 7]],
  stone: [['stone_core', 0.2], ['ore_chunk', 0.25]],
  sand: [['sand_crystal', 0.25], ['stone_core', 0.1]],
  worm: [['shell_plate', 0.25], ['sand_crystal', 0.15]],
  spirit: [['spirit_dust', 0.3], ['spirit_shard', 0.1, 8]],
  wood: [['tree_sap', 0.3], ['hard_bark', 0.25]],
  orc: [['orc_trophy', 0.2], ['rusty_blade', 0.2], ['animal_fat', 0.15]],
};
const KIND_BY_MODEL = { beast: 'beast', golem: 'stone', spirit: 'spirit', worm: 'worm', tree: 'wood', humanoid: 'goblin' };
// その魔物が落とす素材の表 [[素材 ID, 確率], ...]（等級の条件 [, , 最低等級] を満たすものだけ）
export function materialTable(def) {
  if (def.human) return [];   // 略奪者は RAIDERS.drops
  const kind = MAT_KIND[def.id] ?? KIND_BY_MODEL[def.model] ?? 'goblin';
  return MAT_BY_KIND[kind].filter(([, , g]) => g === undefined || def.grade <= g).map(([id, ch]) => [id, ch]);
}
// アイテムの落とし物（どの魔物も、この確率で落とす。持てる数を超えるときは拾えない）
export const ITEM_DROPS = [['potion', 0.04], ['torch', 0.04]];

// ------------------------------------------------------------------ 工房（素材から作る）
// makes: 作れる物（potion 回復薬 / torch 松明 / hone 武器を研ぐ / patch 防具を補強）、needs: 必要な素材、max: 何回まで（強化）
export const RECIPES = [
  { id: 'potion', name: '回復薬', makes: 'potion', needs: { glow_moss: 2 }, desc: '光苔をすりつぶして回復薬を作る。' },
  { id: 'torch', name: '松明', makes: 'torch', needs: { animal_fat: 2 }, desc: '獣脂を布に染み込ませて松明を作る。' },
  { id: 'potion2', name: '回復薬（樹液）', makes: 'potion', needs: { tree_sap: 2 }, desc: '樹液を煮詰めて回復薬を作る。' },
  { id: 'hone', name: '武器を研ぐ', makes: 'hone', stat: 'attack', needs: { ore_chunk: 3, rusty_blade: 2 }, max: 5, bonus: 2, desc: '攻撃力 +2（5 回まで）。' },
  { id: 'patch', name: '防具を補強する', makes: 'patch', stat: 'hp', needs: { beast_hide: 3, bone_shard: 2 }, max: 5, bonus: 6, desc: '最大 HP +6（5 回まで）。' },
  { id: 'hone2', name: '武器を研ぐ（略奪者の剣を使う）', makes: 'hone', needs: { raider_blade: 1, ore_chunk: 1 }, max: 5, desc: '略奪者の剣を溶かして刃を鍛える。攻撃力 +2（研ぐ回数に数える）。' },
  // 上の等級の略奪者の装備から作る強化（研ぐ・補強とは別に数える）。stat: attack（攻撃力）/ hp（最大 HP）
  { id: 'forge', name: '鋼剣で鍛え直す', makes: 'forge', stat: 'attack', needs: { veteran_blade: 1, ore_chunk: 2 }, max: 3, bonus: 6, desc: '歴戦の鋼剣を打ち直して武器に重ねる。攻撃力 +6（3 回まで）。' },
  { id: 'plate', name: '鎖帷子を仕込む', makes: 'plate', stat: 'hp', needs: { veteran_mail: 1, beast_hide: 2 }, max: 3, bonus: 18, desc: '歴戦の鎖帷子を防具の下に仕込む。最大 HP +18（3 回まで）。' },
  { id: 'masterwork', name: '魔剣の刃を移す', makes: 'masterwork', stat: 'attack', needs: { master_blade: 1 }, max: 2, bonus: 15, desc: '名工の魔剣の刃を自分の武器に移す。攻撃力 +15（2 回まで）。' },
  { id: 'masterguard', name: '重鎧の板金を張る', makes: 'masterguard', stat: 'hp', needs: { master_armor: 1 }, max: 2, bonus: 40, desc: '名工の重鎧の板金を防具に張る。最大 HP +40（2 回まで）。' },
  { id: 'patch2', name: '防具を補強する（略奪者の革鎧を使う）', makes: 'patch', needs: { raider_armor: 1, beast_hide: 1 }, max: 5, desc: '略奪者の革鎧を当て布にする。最大 HP +6（補強の回数に数える）。' },
];

// デバッグ用の機能（メニューに「デバッグ」の欄を出す：松明を常に灯す・無敵・魔物を全滅・時間を進める・各階層へワープ）。
// 配布するときは menu: false にする
export const DEBUG = { menu: true };

// ------------------------------------------------------------------ 略奪者
// 迷宮に入った冒険者を襲う人間たち（8〜3 等級）。出現率は低いが、浅い層では魔物以上の脅威になる。
//  ・階層に入ったとき、深さごとの確率（chance）でパーティ（party 人。3 人以上なら頭目つき）が潜んでいる
//  ・獲物を探して階層を歩き回り、一度見つけたらどこまでも追ってくる。魔物と違って安全地帯にも入ってくる
//  ・倒すと装備（売れる・工房で使える）・回復薬・松明・魔石の袋を落とす。上の等級ほど良い物（高く売れる装備や宝飾品）。精髄と魔石は落とさない
export const RAIDERS = {
  byDepth: { 1: { chance: 0.25, party: [1, 2] }, 2: { chance: 0.35, party: [2, 3] }, 3: { chance: 0.2, party: [2, 4] } },
  members: [['raider_sword', 4], ['raider_archer', 2], ['raider_dwarf', 1]],
  leader: 'raider_boss',
  // 等級帯（tier）ごとの落とし物と見た目。上の等級ほど強そうで、良い物を落とす
  //  drops: [[ID, 確率], ...]（同じ ID を複数書くと複数個落とすことがある）。ID は素材・potion・torch・bag（魔石の袋）
  //  bag.count: 魔石の袋に入っている魔石の数 / look: 見た目に重ねる設定 / size: 大きさの倍率
  tiers: [
    { grades: [8, 7], label: '',
      drops: [['raider_blade', 0.45], ['raider_armor', 0.3], ['potion', 0.3], ['torch', 0.25], ['bag', 0.35]],
      bag: { count: [2, 5] }, size: 1, look: {} },
    { grades: [6, 5], label: '手練れ',
      drops: [['veteran_blade', 0.45], ['veteran_mail', 0.35], ['raider_blade', 0.3], ['potion', 0.55], ['potion', 0.3], ['torch', 0.35], ['jeweled_ring', 0.15], ['bag', 0.6]],
      bag: { count: [4, 8] }, size: 1.1,
      look: { armor: 0x8a909a, head: 'helm', pauldron: 0xa8b0bc, belt: 0x4a3a2a, weaponColor: 0xe8eef8, eye: 0xffd040, plume: 0x9a2a2a } },
    { grades: [4, 3], label: '歴戦',
      drops: [['master_blade', 0.5], ['master_armor', 0.4], ['veteran_blade', 0.4], ['veteran_mail', 0.3], ['potion', 0.75], ['potion', 0.5], ['torch', 0.4], ['jeweled_ring', 0.35], ['gold_emblem', 0.25], ['ancient_orb', 0.08], ['bag', 0.9]],
      bag: { count: [6, 12] }, size: 1.2,
      look: { armor: 0x2a2a34, cloth: 0x1a1a22, head: 'helm', pauldron: 0xc8a040, spikes: 0xe0d0a0, belt: 0xc8a040, cape: 0x6a1020, horns: 0xe0d6c0,
        weaponColor: 0x30303a, weaponGlow: 0xff4020, eye: 0xff3010, aura: 0xff5020, shield: 0x2a2a34, shieldMetal: true, shieldBoss: 0xc8a040 } },
  ],
  bag: { grades: [2, 2, 1] },   // 魔石の袋の中身：略奪者の等級 + この数の等級の魔石（9 等級より下にはならない）
  // 略奪者の等級（8〜3 等級）。パーティごとに深さの重み表から 1 つ選ぶ（頭目はそれより 1 つ上。3 等級が上限）。
  // 浅い層ほど低い等級がとても出やすく、高い等級ほど出にくい。1 層の 4・3 等級は 1000 回に 1 回ほど
  gradeWeights: {
    1: { 8: 70, 7: 24, 6: 5, 5: 0.9, 4: 0.09, 3: 0.01 },
    2: { 8: 40, 7: 35, 6: 17, 5: 6, 4: 1.8, 3: 0.2 },
    3: { 8: 18, 7: 30, 6: 28, 5: 16, 4: 6.5, 3: 1.5 },
    deep: { 8: 6, 7: 16, 6: 28, 5: 27, 4: 16, 3: 7 },
  },
  defensePerGrade: 2,   // 等級が 1 つ上がるごとに防御 +2（ステータスは魔物と同じ等級の基準で伸びる）
};
// 略奪者をその等級の強さにした定義を返す（HP・攻撃は GRADE_BASE の比で伸び縮みする）
export function raiderDefAt(id, grade) {
  const b = MONSTERS[id];
  const [h0, a0] = GRADE_BASE[b.grade], [h1, a1] = GRADE_BASE[grade];
  const t = raiderTier(grade);
  const look = { ...b.look, ...t.look, size: (b.look.size ?? 1) * t.size };
  if (b.look.weapon === 'bow') { delete look.shield; delete look.shieldBoss; if (look.head === 'helm' && !t.look.horns) look.head = 'hood'; }   // 弓使いは盾を持たない
  if (b.look.head === 'helm' && b.look.weapon === 'club') look.weaponColor = t.look.weaponColor ?? b.look.weaponColor;
  return { ...b, grade, look, tier: RAIDERS.tiers.indexOf(t), name: `${t.label ? t.label + 'の' : ''}${b.name}［${grade}等級］`,
    hp: Math.round(b.hp * h1 / h0), attack: Math.round(b.attack * a1 / a0),
    defense: Math.max(0, b.defense + (b.grade - grade) * RAIDERS.defensePerGrade) };
}
export function raiderTier(grade) {
  return RAIDERS.tiers.find(t => t.grades.includes(grade)) ?? RAIDERS.tiers[0];
}
export function rollRaiderGrade(depth) {
  const W = RAIDERS.gradeWeights[depth] ?? RAIDERS.gradeWeights.deep;
  const list = Object.entries(W), tot = list.reduce((s, [, w]) => s + w, 0);
  let x = Math.random() * tot;
  for (const [g, w] of list) if ((x -= w) <= 0) return +g;
  return 8;
}

// ------------------------------------------------------------------ 第3層のギミック
// 魔女の目：魔女の森に滞在した時間（hoursPerStack ごと）と、森で倒した魔物（perKill）で蓄積する（最大 max 段階）。
// 最大になると、同じ場所（idleRadius m 以内）に idleSeconds 秒（実時間）留まっただけで強敵が強制的に現れる
export const WITCH_EYE = { max: 10, hoursPerStack: 4, perKill: 1, idleSeconds: 180, idleRadius: 3, monster: 'cannibal_tree' };
// オークの群落地：エリア内のオークの討伐数で、段階的にボスが現れる
export const ORC_TRIGGER = { heroKills: 30, hero: 'orc_hero', lordKills: 80, lord: 'orc_lord' };

// ------------------------------------------------------------------ 古文書（ゲーム内攻略メモ）
// price: 購入価格（ゴールド） / unlock: 条件を満たすと無料で読める（kills: 指定モンスターの累計撃破数）
export const LORE = [
  { id: 'lore_capacity', title: '魂の器について', price: 30,
    text: '器の容量には限りがある。安い精髄で器を埋めてしまった者は、深層で嘆くことになる。' +
          '吸収した精髄は二度と魂から離れない。ただ一つ、忘却の霊薬を除いては。' },
  { id: 'lore_time', title: '閉ざされる迷宮', price: 40,
    text: '迷宮の門は三十日に一度、開放日の夜明け前の数刻だけ開く。' +
          '突入した瞬間から刻が数えられ、第1層は百六十八時間、第2層は二百四十時間、第3層は三百六十時間で閉ざされる。' +
          '閉ざされた層にいた者は、拾ったものを抱えたまま地上へ吐き出される。' },
  { id: 'lore_descend', title: '下層への逃げ込み', price: 70, unlock: { deepest: 2 },
    text: '第1層が閉ざされる直前に下層へ降りれば、その層の閉鎖まで迷宮に留まれる。稼ぎたい者の常套手段だ。' +
          'ただし一度降りた者は、上の層が閉ざされた後には戻れない。早く帰りたければ、閉鎖の前に上層への門を探して戻ることだ。' },
  { id: 'lore_gates', title: '水晶の洞窟の四つの門', price: 50,
    text: '第1層は十字の形をした水晶の洞窟で、東西南北の腕の先にそれぞれ第2層への門がある。' +
          '東は刃狼、西はノーム、南はグール、北はゴブリンの縄張り。中心の空洞、古い記念碑の周りには魔物が近寄らない。' +
          'どの門を通ったかで、たどり着く第2層の地がまったく違う。東は獣の巣窟、南は亡者の地、西は岩の砂漠、北はゴブリンの森だ。' },
  { id: 'lore_second', title: '第2層の四つの地', price: 90, unlock: { deepest: 2 },
    text: '獣の巣窟は分岐だらけの峡谷で、迷えば何日も抜け出せない。亡者の地は暗く泥深いが罠はなく、ひたすら北へ進めば第3層への門に着く。' +
          '岩の砂漠には稀に、砂の下から死の大蚯蚓が現れる。ゴブリンの森は第3層に最も近いが罠だらけで、' +
          '八つの石碑のうち本物は一つだけ。本物が開けば、残りはただの石塊になる。' },
  { id: 'lore_third', title: '巡礼者の道', price: 120, unlock: { deepest: 3 },
    text: '第3層はどの道から来ても一つに合流する広い土地で、中心の尖塔が第4層への入口だ。尖塔を囲む魔女の森では、' +
          '長く留まるほど、殺すほど「魔女の目」が積もる。目が満ちた者が同じ場所に留まれば、人喰い樹が来る。' +
          '森の霊体には刃が通らない。精髄の力で打て。オークの群落地では、オークを狩り続けるとオークヒーローが、さらにその先には災厄が現れる。' },
  { id: 'lore_rift', title: '次元の亀裂', price: 150, unlock: { deepest: 3 },
    text: '第2層には、まれに空間の裂け目が口を開ける。裂け目の中では時が止まり、層の閉鎖も届かない。' +
          '強い魔物がひしめき、奥には亀裂の主が待つ。主はめったに出ない精髄を三度に一度は落とすという。入口の門から元の層へ戻れる。' },
  { id: 'lore_goblin', title: '小鬼の精髄', price: 60, unlock: { kills: 'goblin', count: 5 },
    text: '小鬼の精髄は器をほとんど使わない。器用さが増し、獲物から多くの魔石を剥ぎ取れるようになる。' +
          '急所突きは、ひるんだ相手にこそ真価を発揮する。' },
  { id: 'lore_wolf', title: '灰色の狼', price: 80, unlock: { kills: 'wolf', count: 3 },
    text: '狼は飛びかかる直前に頭を低く下げる。その瞬間に横へ跳べ。' +
          '狼の精髄は脚を軽くし、咆哮で群れを怯ませる力を与える。' },
  { id: 'lore_golem', title: '石の巨人', price: 120, unlock: { kills: 'golem', count: 1 },
    text: '第1層の奥に棲む石の巨人は動きが鈍い。腕を振り上げたら、すぐに間合いの外へ。大振りの後が好機だ。' +
          'その精髄は肉体を岩のように変えるが、器を大きく占める。吸収する前に、器の残りをよく考えよ。' },
];

// ------------------------------------------------------------------ 拠点（換金・商店）
export const HUB = {
  name: '冒険者の宿場',
  // 魔石の買取価格は STONE_GRADES（等級ごと）
  potion: { name: '回復薬', description: '最大 HP の 50% を回復する。迷宮で R キー／回復ボタン。', price: 30, heal: 0.5, max: 3, cooldown: 1.0 },
  // 松明：暗黒地帯に入ると自動で灯り、自分の近く（sight m）だけ見えるようになる。暗黒地帯の中にいる間だけ燃え、1 本で burnHours 時間（ゲーム内）もつ。
  // 持っていないと、暗黒地帯ではほとんど何も見えない（lighting.darkFog）
  torch: { name: '松明', description: '暗黒地帯に入ると自動で灯り、自分の近くだけ見えるようになる。1 本で暗黒地帯の中を 12 時間（ゲーム内）照らす。', price: 40, max: 5, burnHours: 12, sight: 9, light: 16, lightRange: 11 },
  oblivion: { name: '忘却の霊薬', description: '吸収した精髄を 1 つ魂から取り除く。とても貴重。', price: 400,
    inShop: false },   // いまは手に入らない（入手方法は今後追加）
  // 迷宮から地上へ戻る手段は「階層の閉鎖」「力尽きる（出発前に戻る）」と、この巻物のような特殊な効果だけ
  returnScroll: { name: '帰還の巻物', description: '迷宮の中で読むと、その場から地上へ帰還できる（魔石は持ち帰れる）。近くに魔物がいると読めない。', price: 250, max: 1,
    inShop: false },   // いまは商店で売っていない（入手方法は今後追加）
};

// ------------------------------------------------------------------ 初期セーブデータ
export const NEW_GAME = {
  race: 'barbarian',
  stones: {},         // 魔石（等級ごとの個数 { 9: 3, 8: 1 }。拠点で換金する）
  gold: 0,
  absorbed: [],       // 吸収済みの精髄 ID
  skillSlots: [],     // セットしたスキル ID（最大 MAX_SKILL_SLOTS）
  potions: 1,
  oblivion: 0,        // 忘却の霊薬の所持数
  returnScrolls: 0,   // 帰還の巻物の所持数
  torches: 0,         // 松明の所持数
  weaponLevel: 0,
  armorLevel: 0,
  lore: [],           // 読めるようになった古文書 ID
  kills: {},          // モンスター ID ごとの累計撃破数
  cycle: 1,           // 地上ゲートの何周期目か
  day: 1,             // 周期の何日目か（1 = 開放日）
  deepest: 1,         // 到達した最も深い階層
  hour: 0,           // 開放日の都市の時刻（0:00〜。開放日だけ時間が流れる）
  runInProgress: false, // 探索中か（探索中にアプリが終了した場合、次の起動で続きから再開する）
  runs: 0,
  clears: 0,
  level: 1,           // レベル（功績で経験値がたまると上がる）
  exp: 0,             // 次のレベルまでにたまっている経験値
  featsDone: {},      // 一生に 1 回だけの功績のうち、もう得たもの { kind: true }
  feats: [],          // 手に入れた功績の記録（新しい順、最大 FEAT_LOG 件）
  cycleDescent: {},   // その周期に、どの深さまで最初に進んだか { cycle: 周期, depths: [3, 4] }
  riftVisited: false, // 次元の亀裂に入ったことがあるか
  mats: {},           // 素材 { 素材 ID: 個数 }
  hone: 0,            // 工房で武器を研いだ回数
  patch: 0,           // 工房で防具を補強した回数
  forge: 0, plate: 0, masterwork: 0, masterguard: 0,   // 上の等級の略奪者の装備を使った強化の回数
};

// ====================================================================== 拡張：第4〜7層・亀裂・精髄・装備・実績
// ------------------------------------------------------------------ 追加のパッシブ（精髄・装身具の効果）
// hpMultiplier 最大HP の倍率 / hpFlat 最大HP + / attackFlat 攻撃力 + / staminaRegenMultiplier スタミナ回復の倍率
// critBonus 会心率 + / lifeSteal 与えたダメージのこの割合だけ回復 / hpRegen 毎秒、最大HP のこの割合だけ回復
// reach 攻撃の届く距離 +m / attackSpeed 攻撃の間隔の倍率 / lowHpDamage HP 30% 以下のとき与ダメージの倍率
// poiseDamage 体勢を崩す力の倍率 / pierce 敵の防御を無視する量 / ghostTouch 通常攻撃が霊体に効く
// coldResist 寒さ / heatResist 熱 / curseResist 呪い / windResist 突風 に強い / darkSight 暗闇でも少し見える / capacityBonus 魂の器 +
Object.assign(PASSIVES, {
  thick_hide: { name: '分厚い皮', description: '最大HP +10%。', hpMultiplier: 1.1 },
  second_wind: { name: '息継ぎ', description: 'スタミナの回復 +30%。', staminaRegenMultiplier: 1.3 },
  keen_eye: { name: '鷹の目', description: '会心率 +8%。', critBonus: 0.08 },
  blood_drinker: { name: '血を啜る者', description: '与えたダメージの 4% だけ HP を回復する。', lifeSteal: 0.04 },
  regeneration: { name: '再生', description: '毎秒、最大HP の 0.5% を回復する。', hpRegen: 0.005 },
  long_arm: { name: '長い腕', description: '攻撃の届く距離 +0.5m。', reach: 0.5 },
  frost_blood: { name: '凍てつく血', description: '寒さに強い（吹雪の中でも弱らない）。受けるダメージ -5%。', coldResist: true, damageTakenMultiplier: 0.95 },
  fire_heart: { name: '炎の心臓', description: '熱に強い（溶岩の熱を 4 分の 1 に抑える）。', heatResist: true },
  holy_mind: { name: '聖なる心', description: '呪いに強い（呪われた地で HP が削られない）。', curseResist: true },
  night_eye: { name: '夜目', description: '暗闇でも少し先まで見える。', darkSight: true },
  quick_hands: { name: '早業', description: '攻撃の間隔 -15%。', attackSpeed: 0.85 },
  iron_will: { name: '鉄の意志', description: '怯み -40%、受けるダメージ -5%。', flinchMultiplier: 0.6, damageTakenMultiplier: 0.95 },
  berserker: { name: '狂戦士', description: 'HP が 30% 以下のとき、与えるダメージ +35%。', lowHpDamage: 1.35 },
  treasure_nose: { name: '宝の嗅覚', description: '倒した敵の魔石が 1 個増える。', extraStones: 1 },
  feather_step: { name: '羽の足取り', description: '移動速度 +8%、スタミナの回復 +15%。', moveSpeedMultiplier: 1.08, staminaRegenMultiplier: 1.15 },
  crushing_blow: { name: '粉砕の一撃', description: '敵の体勢を崩す力 +50%。', poiseDamage: 1.5 },
  armor_breaker: { name: '鎧砕き', description: '敵の防御を 6 無視する。', pierce: 6 },
  spirit_touch: { name: '霊触', description: '通常攻撃が霊体にも効く。', ghostTouch: true },
  giant_strength: { name: '巨人の膂力', description: '近接攻撃のダメージ +15%、移動速度 -5%。', meleeDamageMultiplier: 1.15, moveSpeedMultiplier: 0.95 },
  wind_walker: { name: '風渡り', description: '突風に押されない。移動速度 +5%。', windResist: true, moveSpeedMultiplier: 1.05 },
  dragon_scale: { name: '竜鱗', description: '受けるダメージ -12%、熱に強い。', damageTakenMultiplier: 0.88, heatResist: true },
  soul_vessel: { name: '魂の深淵', description: '魂の器 +1。', capacityBonus: 1 },
  storm_body: { name: '雷身', description: '移動速度 +10%、会心率 +5%。', moveSpeedMultiplier: 1.1, critBonus: 0.05 },
  undying: { name: '不死身', description: '最大HP +20%、毎秒 0.3% 回復。', hpMultiplier: 1.2, hpRegen: 0.003 },
});

// ------------------------------------------------------------------ 追加のアクティブスキル
// type: melee（arcDeg 360 で周囲すべて）/ dash（前方へ突進。damageMultiplier があれば通り道の敵を斬る。突進中は無敵）
//       heal（最大HP の heal 割合を回復）/ buff（duration 秒、与ダメージ attackMultiplier 倍・移動 speedMultiplier 倍）
//       bolt（前方へ一直線に放つ。range m 先まで。pierce なら貫通）/ nova（周囲 radius m に damageMultiplier 倍。stunTime でひるませ、lifeSteal で回復）
//       guard（duration 秒、受けるダメージ damageTakenMultiplier 倍）
Object.assign(ACTIVE_SKILLS, {
  whirlwind: { name: '旋風斬り', short: '旋風', description: '大剣を振り回し、周囲 2.8m の敵すべてに 1.6 倍のダメージ。', type: 'melee', cooldown: 8, staminaCost: 20, damageMultiplier: 1.6, range: 2.8, arcDeg: 360, color: 0xc8e8ff },
  cleave: { name: '薙ぎ払い', short: '薙ぎ', description: '前方の広い範囲（160°）に 2 倍のダメージ。', type: 'melee', cooldown: 7, staminaCost: 15, damageMultiplier: 2.0, range: 2.8, arcDeg: 160, color: 0xff9a6a },
  crushing_slam: { name: '叩き潰し', short: '潰し', description: '狭い範囲に 3.2 倍の重い一撃。', type: 'melee', cooldown: 10, staminaCost: 18, damageMultiplier: 3.2, range: 3.0, arcDeg: 60, color: 0xd8a060 },
  charge_dash: { name: '猪突', short: '突進', description: '前方へ 7m 突進し、通り道の敵に 1.5 倍のダメージ。突進中は無敵。', type: 'dash', cooldown: 9, staminaCost: 18, distance: 7, damageMultiplier: 1.5, color: 0xffc06a },
  shadow_step: { name: '影渡り', short: '影', description: '前方へ 6m 瞬時に移動する（その間は無敵）。', type: 'dash', cooldown: 6, staminaCost: 12, distance: 6, color: 0x9a7aff },
  heal_light: { name: '癒やしの光', short: '癒', description: '最大HP の 30% を回復する。', type: 'heal', cooldown: 30, staminaCost: 10, heal: 0.3, color: 0x9aff9a },
  troll_regen: { name: '異常再生', short: '再生', description: '最大HP の 55% を回復する。', type: 'heal', cooldown: 50, staminaCost: 20, heal: 0.55, color: 0x6ad86a },
  war_cry: { name: '雄叫び', short: '雄叫', description: '10 秒間、与えるダメージ 1.4 倍。', type: 'buff', cooldown: 30, staminaCost: 10, duration: 10, attackMultiplier: 1.4, color: 0xff6a4a },
  frenzy: { name: '狂奔', short: '狂奔', description: '8 秒間、与えるダメージ 1.25 倍・移動速度 1.25 倍。', type: 'buff', cooldown: 25, staminaCost: 10, duration: 8, attackMultiplier: 1.25, speedMultiplier: 1.25, color: 0xff8ad8 },
  frost_breath: { name: '凍える息', short: '凍息', description: '周囲 6m の敵に 1.2 倍のダメージを与え、2 秒間ひるませる。', type: 'nova', cooldown: 16, staminaCost: 18, radius: 6, damageMultiplier: 1.2, stunTime: 2, color: 0xa8e8ff },
  earthquake: { name: '地鳴り', short: '地鳴', description: '周囲 7m の敵に 1.8 倍のダメージを与え、1 秒間ひるませる。', type: 'nova', cooldown: 20, staminaCost: 25, radius: 7, damageMultiplier: 1.8, stunTime: 1, color: 0xc89a5a },
  soul_drain: { name: '魂喰らい', short: '魂喰', description: '周囲 5m の敵に 1.2 倍のダメージ。与えたダメージの半分を回復する。', type: 'nova', cooldown: 18, staminaCost: 15, radius: 5, damageMultiplier: 1.2, lifeSteal: 0.5, color: 0xd06bff },
  meteor: { name: '星落とし', short: '星', description: '周囲 8m の敵に 3 倍のダメージを与え、2 秒間ひるませる。', type: 'nova', cooldown: 60, staminaCost: 35, radius: 8, damageMultiplier: 3.0, stunTime: 2, color: 0xffe08a },
  fire_bolt: { name: '火球', short: '火球', description: '前方 14m へ火の玉を放ち、最初に当たった敵に 2.2 倍のダメージ。', type: 'bolt', cooldown: 5, staminaCost: 12, range: 14, damageMultiplier: 2.2, color: 0xff7a2a },
  lightning: { name: '雷撃', short: '雷', description: '前方 18m を一直線に貫き、当たった敵すべてに 1.8 倍のダメージ。', type: 'bolt', cooldown: 9, staminaCost: 18, range: 18, damageMultiplier: 1.8, pierce: true, color: 0xfff27a },
  piercing_lance: { name: '貫きの槍', short: '貫槍', description: '前方 10m を貫き、当たった敵すべてに 2.8 倍のダメージ。', type: 'bolt', cooldown: 12, staminaCost: 20, range: 10, damageMultiplier: 2.8, pierce: true, color: 0xe8f0ff },
  wind_blade: { name: '風の刃', short: '風刃', description: '前方 16m へ風の刃を飛ばし、最初に当たった敵に 1.6 倍のダメージ。', type: 'bolt', cooldown: 4, staminaCost: 8, range: 16, damageMultiplier: 1.6, color: 0xb8ffd8 },
  iron_wall: { name: '鉄壁', short: '鉄壁', description: '5 秒間、受けるダメージを 80% 減らす。', type: 'guard', cooldown: 22, staminaCost: 0, duration: 5, damageTakenMultiplier: 0.2, color: 0xa8b0c0 },
  bark_skin: { name: '樹皮の守り', short: '樹皮', description: '12 秒間、受けるダメージを 45% 減らす。', type: 'guard', cooldown: 30, staminaCost: 0, duration: 12, damageTakenMultiplier: 0.55, color: 0x8a6a3a },
});

// ------------------------------------------------------------------ 追加の精髄
// 精髄の等級（rank）は元の魔物の等級と同じ。容量（cost）は等級が高いほど大きい
export const ESSENCE_COST = { 9: 1, 8: 2, 7: 3, 6: 3, 5: 4, 4: 4, 3: 5, 2: 5, 1: 6 };
function ess(id, name, rank, statBonus, passiveSkill, activeSkill, color) {
  return { id, name, rank, cost: ESSENCE_COST[rank], statBonus, passiveSkill, activeSkill, color };
}
Object.assign(ESSENCES, {
  // 第1〜3層の魔物
  essence_gnome: ess('essence_gnome', 'ノームの精髄', 9, { VIT: 1, MND: 2 }, 'treasure_nose', 'bark_skin', 0xd9a77a),
  essence_ghoul: ess('essence_ghoul', 'グールの精髄', 9, { STR: 2, VIT: 1 }, 'blood_drinker', 'cleave', 0x8c948a),
  essence_skeleton: ess('essence_skeleton', 'スケルトンの精髄', 9, { VIT: 2, MND: 1 }, 'iron_will', 'iron_wall', 0xe6e0cc),
  essence_kobold: ess('essence_kobold', 'コボルドの精髄', 9, { AGI: 3 }, 'feather_step', 'shadow_step', 0x9a7a5a),
  essence_banshee: ess('essence_banshee', 'バンシーの精髄', 9, { MND: 3, MAG: 1 }, 'night_eye', 'frost_breath', 0xb8c8e8),
  essence_fairy: ess('essence_fairy', 'フェアリーの精髄', 9, { MAG: 2, MND: 2 }, 'second_wind', 'heal_light', 0xbfffd8),
  essence_wraith: ess('essence_wraith', 'レイスの精髄', 9, { AGI: 2, MND: 2 }, 'spirit_touch', 'wind_blade', 0x6a7a9a),
  essence_boar: ess('essence_boar', '角猪の精髄', 9, { STR: 2, VIT: 2 }, 'thick_hide', 'charge_dash', 0x8a5a30),
  essence_bear: ess('essence_bear', '月輪岩熊の精髄', 9, { STR: 3, VIT: 3 }, 'giant_strength', 'crushing_slam', 0x3a3a44),
  essence_saber: ess('essence_saber', 'サーベルタイガーの精髄', 8, { AGI: 3, STR: 2 }, 'keen_eye', 'cleave', 0xc08a3a),
  essence_werewolf: ess('essence_werewolf', 'ウェアウルフの精髄', 8, { STR: 3, AGI: 2 }, 'regeneration', 'frenzy', 0xffd24a),
  essence_fiend: ess('essence_fiend', 'デスフィーンドの精髄', 8, { STR: 4 }, 'berserker', 'soul_drain', 0xff3a3a),
  essence_sandworm: ess('essence_sandworm', 'サンドワームの精髄', 8, { VIT: 4, STR: 1 }, 'thick_hide', 'earthquake', 0xc9a46a),
  essence_owlbear: ess('essence_owlbear', 'アウルベアの精髄', 8, { STR: 3, VIT: 2 }, 'crushing_blow', 'whirlwind', 0x7a6040),
  essence_dryad: ess('essence_dryad', 'ドライアドの精髄', 8, { MAG: 3, MND: 3 }, 'regeneration', 'heal_light', 0x8ac87a),
  essence_orc: ess('essence_orc', 'オーク戦士の精髄', 8, { STR: 4, VIT: 1 }, 'long_arm', 'war_cry', 0x6f7f3c),
  essence_dullahan: ess('essence_dullahan', 'デュラハンの精髄', 7, { VIT: 4, STR: 3 }, 'crushing_blow', 'piercing_lance', 0x3a3a46),
  essence_hobgoblin: ess('essence_hobgoblin', 'ホブゴブリンの精髄', 7, { STR: 5, VIT: 2 }, 'giant_strength', 'war_cry', 0x5a8a3a),
  essence_troll: ess('essence_troll', 'ハーフトロールの精髄', 7, { VIT: 6, STR: 2 }, 'regeneration', 'troll_regen', 0x6a7a5a),
  essence_cannibal: ess('essence_cannibal', '人喰い樹の精髄', 7, { VIT: 5, STR: 3 }, 'blood_drinker', 'whirlwind', 0x3a2a20),
  essence_death_knight: ess('essence_death_knight', 'デスナイトの精髄', 6, { VIT: 6, STR: 5 }, 'armor_breaker', 'iron_wall', 0x2a2a36),
  essence_orc_hero: ess('essence_orc_hero', 'オークヒーローの精髄', 5, { STR: 8, VIT: 5 }, 'berserker', 'earthquake', 0xffd24a),
  essence_death_worm: ess('essence_death_worm', 'デスワームの精髄', 5, { VIT: 9, STR: 4 }, 'undying', 'earthquake', 0x6a3a5a),
  essence_orc_lord: ess('essence_orc_lord', 'オークロードの精髄', 2, { STR: 16, VIT: 12, AGI: 3 }, 'giant_strength', 'meteor', 0xff2a2a),
  // 第4層 凍てつく峡谷
  essence_frost_wolf: ess('essence_frost_wolf', '氷牙狼の精髄', 7, { AGI: 5, VIT: 2 }, 'frost_blood', 'frost_breath', 0xa8e0ff),
  essence_yeti: ess('essence_yeti', 'イエティの精髄', 6, { STR: 6, VIT: 5 }, 'frost_blood', 'crushing_slam', 0xe8f0f8),
  essence_ice_golem: ess('essence_ice_golem', '氷のゴーレムの精髄', 6, { VIT: 8, STR: 3 }, 'iron_will', 'iron_wall', 0x9ad8ff),
  essence_frost_giant: ess('essence_frost_giant', '霜の巨人の精髄', 4, { STR: 10, VIT: 9 }, 'giant_strength', 'frost_breath', 0x6ab8ff),
  // 第5層 灼熱の坑道
  essence_salamander: ess('essence_salamander', 'サラマンダーの精髄', 6, { AGI: 5, MAG: 3 }, 'fire_heart', 'fire_bolt', 0xff7a3a),
  essence_hellhound: ess('essence_hellhound', 'ヘルハウンドの精髄', 5, { AGI: 6, STR: 5 }, 'quick_hands', 'charge_dash', 0xff4a1a),
  essence_magma_golem: ess('essence_magma_golem', '溶岩ゴーレムの精髄', 5, { VIT: 10, STR: 5 }, 'fire_heart', 'earthquake', 0xff8a2a),
  essence_lava_drake: ess('essence_lava_drake', '溶岩竜の精髄', 3, { STR: 13, VIT: 12, MAG: 4 }, 'dragon_scale', 'meteor', 0xff5a1a),
  // 第6層 沈んだ王都
  essence_fallen_knight: ess('essence_fallen_knight', '堕ちた騎士の精髄', 5, { STR: 7, VIT: 6 }, 'armor_breaker', 'piercing_lance', 0x5a5a6a),
  essence_gargoyle: ess('essence_gargoyle', 'ガーゴイルの精髄', 4, { VIT: 11, STR: 4 }, 'iron_will', 'bark_skin', 0x7a7a72),
  essence_lich: ess('essence_lich', 'リッチの精髄', 4, { MAG: 10, MND: 8 }, 'holy_mind', 'soul_drain', 0x9a7aff),
  essence_shadow: ess('essence_shadow', '影の精髄', 4, { AGI: 9, MND: 4 }, 'night_eye', 'shadow_step', 0x2a1a3a),
  essence_ghost_king: ess('essence_ghost_king', '亡霊王の精髄', 2, { STR: 12, VIT: 12, MND: 10 }, 'soul_vessel', 'soul_drain', 0xb0a0ff),
  // 第7層 天空の庭園
  essence_harpy: ess('essence_harpy', 'ハーピーの精髄', 4, { AGI: 10, STR: 3 }, 'wind_walker', 'wind_blade', 0xd8c8a8),
  essence_griffon: ess('essence_griffon', 'グリフォンの精髄', 3, { AGI: 11, STR: 8 }, 'keen_eye', 'charge_dash', 0xd8a84a),
  essence_storm: ess('essence_storm', '嵐の精霊の精髄', 3, { MAG: 12, AGI: 6 }, 'storm_body', 'lightning', 0xfff27a),
  essence_treant: ess('essence_treant', 'トレントの精髄', 3, { VIT: 16, STR: 6 }, 'undying', 'bark_skin', 0x5a8a3a),
  essence_sky_dragon: ess('essence_sky_dragon', '天竜の精髄', 1, { STR: 18, VIT: 18, AGI: 8, MAG: 8 }, 'dragon_scale', 'meteor', 0x8ad8ff),
});

// ------------------------------------------------------------------ 第4〜7層の魔物
const ICE = { stone: 0xb8e0f0, dark: 0x7aa8c8, glow: 0x7ff0ff };
const LAVA = { stone: 0x4a2a20, dark: 0x2a1410, glow: 0xff6a1a };
const KNIGHT = { skin: 0x2a2a30, cloth: 0x1a1a24, armor: 0x4a4a58, head: 'helm', weapon: 'sword', shield: 0x3a3a48, shieldMetal: true, eye: 0x7ff0ff, size: 1.15 };
Object.assign(MONSTERS, {
  // ---- 第4層 凍てつく峡谷（7〜6 等級）
  frost_wolf: mon('frost_wolf', '氷牙狼', 7, 'beast', { fur: 0xd8e8f0, dark: 0x8aa8c0, blade: 0xbfefff, eye: 0x7ff0ff, size: 1.1 }, { hp: 1.1, speed: 5.4, aggro: 15, range: 2.0, windup: 0.35, cd: 1.0, radius: 0.6, kb: 0.3, lunge: true }),
  snow_ape: mon('snow_ape', '雪猿', 7, 'humanoid', { skin: 0xe8e8f0, cloth: 0xc8c8d8, head: 'wolf', weapon: 'claw', size: 1.3, build: 1.2, hunch: 0.25, eye: 0x7ab8ff }, { hp: 1.2, speed: 4.0, range: 1.9, kb: 0.4 }),
  ice_beetle: mon('ice_beetle', '氷殻甲虫', 7, 'worm', { skin: 0x9ad8f0, dark: 0x4a7aa0, mouth: 0x1a2a4a, size: 1.0, segs: 4 }, { hp: 1.4, defense: 6, speed: 3.0, range: 1.9, windup: 0.6, radius: 0.7, kb: 0.7 }),
  frost_wraith: mon('frost_wraith', '霜の亡霊', 7, 'spirit', { color: 0xc8f0ff, glow: 0x9ae8ff, style: 'cloak' }, { speed: 3.4, physImmune: true, ...MAGIC, ranged: { speed: 11, color: 0xbff4ff } }),
  ice_golem: mon('ice_golem', '氷のゴーレム', 6, 'golem', ICE, { hp: 1.3, defense: 8, speed: 1.9, range: 2.3, windup: 0.85, cd: 1.9, radius: 0.85, kb: 0.9 }),
  yeti: mon('yeti', 'イエティ', 6, 'humanoid', { skin: 0xf0f0f8, cloth: 0xd8d8e8, head: 'orc', weapon: 'claw', size: 1.7, build: 1.35, eye: 0x4a8aff }, { hp: 1.3, speed: 3.4, range: 2.3, windup: 0.55, radius: 0.8, kb: 0.7 }),
  frost_mage: mon('frost_mage', '氷の魔術師', 6, 'humanoid', { skin: 0xb8d0e8, cloth: 0x3a5a8a, head: 'hood', weapon: 'staff', magic: 0x9ae8ff, eye: 0x9ae8ff }, { hp: 0.8, ...MAGIC, ranged: { speed: 13, color: 0x9ae8ff } }),
  frost_giant: mon('frost_giant', '霜の巨人', 4, 'humanoid', { skin: 0x8ab8e0, cloth: 0x3a5a7a, armor: 0xb8d8f0, head: 'helm', weapon: 'club', weaponColor: 0xbfefff, size: 2.3, build: 1.4, eye: 0x7ff0ff, horns: 0xe8f8ff }, { hp: 1.2, speed: 3.0, aggro: 18, range: 3.0, windup: 0.7, radius: 1.1, kb: 1, defense: 6 }),
  // ---- 第5層 灼熱の坑道（6〜5 等級）
  fire_imp: mon('fire_imp', 'ファイアインプ', 6, 'humanoid', { skin: 0xc83a1a, cloth: 0x3a1a10, head: 'goblin', weapon: 'claw', size: 0.8, eye: 0xffd24a, horns: 0x2a1a10 }, { hp: 0.8, speed: 4.6, ...MAGIC, ranged: { speed: 13, color: 0xff7a2a }, aggro: 15 }),
  salamander: mon('salamander', 'サラマンダー', 6, 'beast', { fur: 0xd8502a, dark: 0x6a1a0a, eye: 0xffe04a, tall: 0.5, long: 1.6, size: 1.1, fangs: true }, { hp: 1.1, speed: 4.2, range: 2.0, windup: 0.4, radius: 0.6, kb: 0.4, lunge: true }),
  flame_spirit: mon('flame_spirit', '炎の精霊', 6, 'spirit', { style: 'wisp', color: 0xff7a2a, glow: 0xffd24a, size: 1.2 }, { speed: 3.6, physImmune: true, ...MAGIC, ranged: { speed: 12, color: 0xff9a3a } }),
  dwarf_wraith: mon('dwarf_wraith', '坑夫の亡霊', 6, 'humanoid', { skin: 0x6a6a72, cloth: 0x3a3a42, armor: 0x5a5a62, head: 'helm', weapon: 'pick', size: 0.9, build: 1.3, beard: 0x8a8a92, eye: 0xff9a3a }, { hp: 1.3, defense: 5, speed: 3.0 }),
  hellhound: mon('hellhound', 'ヘルハウンド', 5, 'beast', { fur: 0x2a1a1a, dark: 0x140a0a, blade: 0xff6a1a, eye: 0xff3a0a, size: 1.25, fangs: true }, { speed: 5.6, aggro: 16, range: 2.2, windup: 0.3, cd: 0.9, radius: 0.7, kb: 0.4, lunge: true }),
  magma_golem: mon('magma_golem', '溶岩ゴーレム', 5, 'golem', { ...LAVA, size: 1.15 }, { hp: 1.3, defense: 9, speed: 1.9, range: 2.4, windup: 0.85, cd: 1.9, radius: 0.95, kb: 1 }),
  lava_worm: mon('lava_worm', '溶岩蟲', 5, 'worm', { skin: 0xff6a1a, dark: 0x3a1408, mouth: 0xffd24a, size: 1.4, segs: 7 }, { speed: 3.8, range: 2.6, windup: 0.6, cd: 1.6, radius: 0.9, kb: 0.9 }),
  lava_drake: mon('lava_drake', '溶岩竜', 3, 'beast', { fur: 0x6a1a0a, dark: 0x2a0a04, blade: 0xff8a2a, horns: 0x2a1a10, eye: 0xffd24a, size: 2.2, long: 1.4, fangs: true }, { hp: 1.1, speed: 4.2, aggro: 18, range: 3.2, windup: 0.6, cd: 1.4, radius: 1.3, kb: 1, defense: 8 }),
  // ---- 第6層 沈んだ王都（5〜4 等級）
  fallen_knight: mon('fallen_knight', '堕ちた騎士', 5, 'humanoid', KNIGHT, { speed: 3.4, range: 2.1, radius: 0.6, kb: 0.6, defense: 8 }),
  royal_archer: mon('royal_archer', '王都の亡霊弓兵', 5, 'humanoid', { ...SKELETON, cloth: 0x3a2a5a, armor: 0x4a4a58, weapon: 'bow', eye: 0xd06bff }, { hp: 0.8, ...BOW, aggro: 16 }),
  cursed_hound: mon('cursed_hound', '呪われた猟犬', 5, 'beast', { fur: 0x3a2a4a, dark: 0x1a1024, eye: 0xd06bff, fangs: true, size: 1.1 }, { speed: 5.4, range: 2.0, windup: 0.3, radius: 0.6, kb: 0.3, lunge: true }),
  gargoyle: mon('gargoyle', 'ガーゴイル', 4, 'golem', { stone: 0x6a6a64, dark: 0x4a4a44, glow: 0xd06bff, size: 0.95 }, { defense: 10, speed: 3.2, range: 2.2, windup: 0.6, cd: 1.5, radius: 0.8, kb: 0.8 }),
  shadow: mon('shadow', '影', 4, 'spirit', { color: 0x1a1024, glow: 0x6a3aff, style: 'cloak', opacity: 0.9 }, { speed: 4.2, physImmune: true, range: 1.8 }),
  lich: mon('lich', 'リッチ', 4, 'humanoid', { ...SKELETON, cloth: 0x2a1a4a, head: 'skull', weapon: 'staff', magic: 0xd06bff, eye: 0xd06bff, cape: 0x1a0a2a, size: 1.15 }, { hp: 0.9, ...MAGIC, ranged: { speed: 13, color: 0xd06bff }, cd: 1.8 }),
  ghost_king: mon('ghost_king', '亡霊王', 2, 'humanoid', { ...KNIGHT, armor: 0x6a5a9a, cloth: 0x2a1a4a, cape: 0x4a1a6a, eye: 0xd06bff, aura: 0x9a6aff, size: 1.9, horns: 0xe0d6c0, weaponGlow: 0xb07cff }, { speed: 3.6, aggro: 18, range: 2.8, radius: 0.9, kb: 1, defense: 10 }),
  // ---- 第7層 天空の庭園（4〜3 等級）
  harpy: mon('harpy', 'ハーピー', 4, 'spirit', { style: 'fairy', color: 0xd8c8a8, glow: 0xffe8b0, size: 1.4 }, { speed: 4.8, ...BOW, ranged: { speed: 16, color: 0xffe8b0 } }),
  sky_knight: mon('sky_knight', '天空の騎士', 4, 'humanoid', { ...KNIGHT, armor: 0xd8e0f0, cloth: 0x3a5a9a, shield: 0xd8e0f0, eye: 0x9ae8ff, plume: 0x3a6aff, pauldron: 0xffd860 }, { speed: 3.6, range: 2.2, radius: 0.6, kb: 0.6, defense: 10 }),
  cloud_golem: mon('cloud_golem', '雲のゴーレム', 4, 'golem', { stone: 0xe8f0f8, dark: 0xb8c8d8, glow: 0x9ae8ff, size: 1.2 }, { hp: 1.3, defense: 6, speed: 2.2, range: 2.5, windup: 0.8, cd: 1.8, radius: 1.0, kb: 1 }),
  griffon: mon('griffon', 'グリフォン', 3, 'beast', { fur: 0xd8a84a, dark: 0xf0e8d8, horns: 0x3a2a1a, eye: 0xffd24a, size: 1.6, fangs: false }, { speed: 6.0, aggro: 18, range: 2.4, windup: 0.35, cd: 1.0, radius: 0.9, kb: 0.6, lunge: true }),
  storm_spirit: mon('storm_spirit', '嵐の精霊', 3, 'spirit', { style: 'wisp', color: 0xfff27a, glow: 0xffffff, size: 1.3 }, { speed: 4.2, physImmune: true, ...MAGIC, ranged: { speed: 18, color: 0xfff27a } }),
  treant: mon('treant', 'トレント', 3, 'tree', { bark: 0x5a4a30, leaf: 0x5a9a4a, eye: 0x9affff, size: 1.6 }, { hp: 1.5, speed: 2.0, range: 3.0, windup: 0.7, radius: 1.1, kb: 1, defense: 6 }),
  sky_dragon: mon('sky_dragon', '天竜', 1, 'beast', { fur: 0x8ad8ff, dark: 0xe8f8ff, blade: 0xffffff, horns: 0xffe08a, eye: 0xffffff, size: 2.6, long: 1.5, fangs: true }, { speed: 5.0, aggro: 22, range: 3.6, windup: 0.6, cd: 1.3, radius: 1.5, kb: 1, defense: 12 }),
});

// 魔物 → 落とす精髄（確率は等級ごと。'rare' の強敵は高め）
const ESSENCE_SOURCES = {
  gnome: 'essence_gnome', ghoul: 'essence_ghoul', skeleton_warrior: 'essence_skeleton', kobold: 'essence_kobold', banshee: 'essence_banshee',
  fairy: 'essence_fairy', wraith: 'essence_wraith', horned_boar: 'essence_boar', moon_bear: 'essence_bear', saber_tiger: 'essence_saber',
  werewolf: 'essence_werewolf', death_fiend: 'essence_fiend', sandworm: 'essence_sandworm', owlbear: 'essence_owlbear', dryad: 'essence_dryad',
  orc_warrior: 'essence_orc', dullahan: 'essence_dullahan', hobgoblin: 'essence_hobgoblin', half_troll: 'essence_troll', cannibal_tree: 'essence_cannibal',
  death_knight: 'essence_death_knight', orc_hero: 'essence_orc_hero', death_worm: 'essence_death_worm', orc_lord: 'essence_orc_lord',
  frost_wolf: 'essence_frost_wolf', yeti: 'essence_yeti', ice_golem: 'essence_ice_golem', frost_giant: 'essence_frost_giant',
  salamander: 'essence_salamander', hellhound: 'essence_hellhound', magma_golem: 'essence_magma_golem', lava_drake: 'essence_lava_drake',
  fallen_knight: 'essence_fallen_knight', gargoyle: 'essence_gargoyle', lich: 'essence_lich', shadow: 'essence_shadow', ghost_king: 'essence_ghost_king',
  harpy: 'essence_harpy', griffon: 'essence_griffon', storm_spirit: 'essence_storm', treant: 'essence_treant', sky_dragon: 'essence_sky_dragon',
};
export const ESSENCE_CHANCE = { normal: 0.004, strong: 0.05 };   // strong：5 等級以上の希少な強敵（オークヒーロー・デスワーム・各層のまれな強敵）
for (const [mid, eid] of Object.entries(ESSENCE_SOURCES)) {
  const m = MONSTERS[mid];
  if (m && !m.drops.length) m.drops = [{ essence: eid, chance: m.grade <= 5 && ESSENCES[eid].rank <= 5 && ['orc_hero', 'death_worm', 'orc_lord', 'frost_giant', 'lava_drake', 'ghost_king', 'sky_dragon'].includes(mid) ? ESSENCE_CHANCE.strong : ESSENCE_CHANCE.normal }];
}

// 新しい魔物の素材
Object.assign(MATERIALS, {
  frost_crystal: { name: '霜の結晶', price: 70 },
  ice_fang: { name: '氷の牙', price: 90 },
  salamander_scale: { name: '火蜥蜴の鱗', price: 120 },
  magma_core: { name: '溶岩の核', price: 160 },
  cursed_bone: { name: '呪われた骨', price: 140 },
  knight_crest: { name: '騎士の紋章', price: 210 },
  griffon_feather: { name: 'グリフォンの羽', price: 260 },
  storm_crystal: { name: '嵐の結晶', price: 320 },
  dragon_scale: { name: '竜の鱗', price: 1200, rare: 2 },
  star_iron: { name: '星鉄の塊', price: 900, rare: 1 },
});
Object.assign(MAT_BY_KIND, {
  ice: [['frost_crystal', 0.3], ['ice_fang', 0.15], ['beast_hide', 0.15]],
  fire: [['salamander_scale', 0.25], ['magma_core', 0.15], ['ore_chunk', 0.2]],
  ruin: [['cursed_bone', 0.3], ['knight_crest', 0.15], ['cursed_cloth', 0.15]],
  sky: [['griffon_feather', 0.25], ['storm_crystal', 0.15], ['star_iron', 0.03]],
  dragon: [['dragon_scale', 0.6], ['magma_core', 0.4]],
});
for (const id of ['frost_wolf', 'snow_ape', 'ice_beetle', 'frost_wraith', 'ice_golem', 'yeti', 'frost_mage', 'frost_giant']) MAT_KIND[id] = 'ice';
for (const id of ['fire_imp', 'salamander', 'flame_spirit', 'dwarf_wraith', 'hellhound', 'magma_golem', 'lava_worm']) MAT_KIND[id] = 'fire';
for (const id of ['fallen_knight', 'royal_archer', 'cursed_hound', 'gargoyle', 'shadow', 'lich', 'ghost_king']) MAT_KIND[id] = 'ruin';
for (const id of ['harpy', 'sky_knight', 'cloud_golem', 'griffon', 'storm_spirit', 'treant']) MAT_KIND[id] = 'sky';
for (const id of ['lava_drake', 'sky_dragon']) MAT_KIND[id] = 'dragon';

// ------------------------------------------------------------------ 第4〜7層
// hazard（地域の危険）：chill 吹雪（スタミナの回復 ×0.4・移動 ×0.85）/ heat 熱気（溶岩 L の上で毎秒 最大HP の 8%）/
//   curse 呪い（毎秒 最大HP の 1%。HP 25% までしか減らない）/ gale 突風（ときどき強い風に押される）
// 対策：精髄・装身具の耐性（coldResist / heatResist / curseResist / windResist）か、道具（火酒・耐火の軟膏・清めの水）。道具は危険な場所に入ると自動で使う
export const HAZARDS = {
  chill: { name: '吹雪', item: 'warmDrink', resist: 'coldResist', staminaRegen: 0.4, speed: 0.85,
    enter: '吹雪の中に入った。体が冷えて動きが鈍る……。', protected: '火酒で体を温めている。' },
  heat: { name: '溶岩', item: 'fireSalve', resist: 'heatResist', lavaDamage: 0.08, resisted: 0.25,
    enter: '溶岩の熱気が肌を焼く。溶岩の上を歩くと大やけどする！', protected: '耐火の軟膏が熱を防いでいる。' },
  curse: { name: '呪い', item: 'holyWater', resist: 'curseResist', drain: 0.01, floor: 0.25,
    enter: '呪われた地に入った。生命が少しずつ吸い取られていく……。', protected: '清めの水が呪いを退けている。' },
  gale: { name: '突風', resist: 'windResist', push: 7, every: [3, 6],
    enter: '強い風が吹き荒れている。足元に気をつけろ。' },
};
const SZ = [[[4, 7], 0.3], [[2, 3], 0.4], [[1, 1], 0.3]];
FLOORS.splice(FLOORS.findIndex(f => f.id === 4), 1,
  {
    id: 4, depth: 4,
    name: '第4層 凍てつく峡谷',
    description: '氷に閉ざされた深い峡谷。吹雪の吹き荒れる一帯では体が冷えて動きが鈍る（火酒か寒さへの耐性で防げる）。',
    closeHours: 480,
    generator: 'openField', theme: 'ice', genOpt: { rows: 75, cols: 75, cliffs: 14, cliffRad: 3, props: 0.025, groups: 30, rifts: 3, zones: [['blizzard', 0.6]], start: 'south' },
    next: 5, prev: 3, riftPortalSpawnRate: 0.35,
    regions: {
      main: { name: '氷の峡谷', sizes: SZ, monsters: [['frost_wolf', 3], ['snow_ape', 3], ['ice_beetle', 2], ['frost_wraith', 1.5], ['ice_golem', 1], ['yeti', 1], ['frost_mage', 1.2], ['frost_giant', 0.02, 'rare']] },
      blizzard: { name: '吹雪の谷', hazard: 'chill', sizes: SZ, monsters: [['frost_wolf', 2], ['yeti', 2], ['ice_golem', 1.5], ['frost_wraith', 2], ['frost_giant', 0.04, 'rare']] },
    },
    lighting: { mode: 'night', ambient: 0xc8d8f0, ambientIntensity: 3.0, fog: 0x8a9ab8, zenith: 0x3a4a6a, sight: 46, moon: 1.6, stars: false, torchColor: 0xffc890, snow: true },
  },
  {
    id: 5, depth: 5,
    name: '第5層 灼熱の坑道',
    description: '溶岩の流れる古い坑道。溶岩の上は大やけどする（耐火の軟膏か熱への耐性で抑えられる）。',
    closeHours: 600,
    generator: 'openField', theme: 'lava', genOpt: { rows: 71, cols: 71, cliffs: 22, cliffRad: 3.2, props: 0.03, hazard: 'L', hazardBlobs: 26, groups: 30, rifts: 3, start: 'north' },
    next: 6, prev: 4, riftPortalSpawnRate: 0.35,
    regions: {
      main: { name: '灼熱の坑道', hazard: 'heat', sizes: SZ, monsters: [['fire_imp', 3], ['salamander', 3], ['flame_spirit', 1.5], ['dwarf_wraith', 2], ['hellhound', 1.5], ['magma_golem', 1], ['lava_worm', 1], ['lava_drake', 0.02, 'rare']] },
    },
    lighting: { ambient: 0xffb08a, ambientIntensity: 3.4, fog: 0x2a1008, torchColor: 0xff8a3a },
  },
  {
    id: 6, depth: 6,
    name: '第6層 沈んだ王都',
    description: '迷宮に呑まれた古い王都の廃墟。呪われた区画では命が少しずつ吸い取られる（清めの水か呪いへの耐性で防げる）。',
    closeHours: 720,
    generator: 'openField', theme: 'ruin', genOpt: { rows: 79, cols: 79, cliffs: 30, cliffRad: 2.2, props: 0.05, groups: 32, rifts: 3, zones: [['cursed', 0.58]], start: 'west' },
    next: 7, prev: 5, riftPortalSpawnRate: 0.35,
    regions: {
      main: { name: '王都の廃墟', sizes: SZ, monsters: [['fallen_knight', 3], ['royal_archer', 2], ['cursed_hound', 2.5], ['gargoyle', 1.2], ['shadow', 1], ['lich', 0.8], ['ghost_king', 0.015, 'rare']] },
      cursed: { name: '呪われた区画', hazard: 'curse', sizes: SZ, monsters: [['shadow', 2], ['lich', 1.5], ['cursed_hound', 2], ['fallen_knight', 1], ['ghost_king', 0.03, 'rare']] },
    },
    lighting: { mode: 'night', ambient: 0xb0a4cc, ambientIntensity: 3.4, fog: 0x2a2238, zenith: 0x0a0618, sight: 44, moon: 1.2, stars: true, torches: true, torchColor: 0xb07cff },
  },
  {
    id: 7, depth: 7,
    name: '第7層 天空の庭園',
    description: '雲の上に浮かぶ庭園。突風の吹く一帯では体ごと押し流される（風への耐性で防げる）。いまのところ最も深い階層。',
    closeHours: 840,
    generator: 'openField', theme: 'sky', genOpt: { rows: 79, cols: 79, cliffs: 18, cliffRad: 3.5, props: 0.03, groups: 32, rifts: 3, zones: [['gale', 0.55]], start: 'east', noNext: true },
    next: null, prev: 6, riftPortalSpawnRate: 0.35,
    regions: {
      main: { name: '天空の庭園', sizes: SZ, monsters: [['harpy', 3], ['sky_knight', 2.5], ['cloud_golem', 1.5], ['griffon', 1], ['storm_spirit', 1], ['treant', 1.2], ['sky_dragon', 0.01, 'rare']] },
      gale: { name: '風の回廊', hazard: 'gale', sizes: SZ, monsters: [['harpy', 3], ['griffon', 1.5], ['storm_spirit', 1.5], ['sky_dragon', 0.02, 'rare']] },
    },
    lighting: { mode: 'night', ambient: 0xe8f0ff, ambientIntensity: 3.4, fog: 0xa8c8e8, zenith: 0x4a8ad8, sight: 70, moon: 2.0, stars: false, torchColor: 0xffe8b0 },
  },
);
// 第1層・第3層にも亀裂が現れる
FLOORS.find(f => f.id === 1).riftPortalSpawnRate = 0.2;
FLOORS.find(f => f.id === 3).riftPortalSpawnRate = 0.3;
Object.assign(RAIDERS.byDepth, { 4: { chance: 0.15, party: [2, 4] }, 5: { chance: 0.12, party: [3, 4] }, 6: { chance: 0.1, party: [3, 5] }, 7: { chance: 0.08, party: [3, 5] } });

// ------------------------------------------------------------------ 次元の亀裂（深さ × 種類）
// 階層に現れた亀裂は、その深さの亀裂のどれかにつながる（入るまでどれかはわからない）。中では時間が止まる。
// 亀裂の主（X）を倒すと「踏破」。宝物庫には宝箱（Q）がある
export const RIFT_KINDS = {
  arena: { name: '闘技場', desc: '円形の闘技場。亀裂の主が待ち構えている。', weight: 3,
    lighting: { ambient: 0xa86a98, ambientIntensity: 3.2, fog: 0x1a0a16, torchColor: 0xff5ad8 } },
  halls: { name: '連なる広間', desc: '広間が奥へと連なる。奥ほど敵が多い。', weight: 3,
    lighting: { ambient: 0x8a7ab8, ambientIntensity: 3.0, fog: 0x100a1c, torchColor: 0xb08cff } },
  maze: { name: '闇の迷い路', desc: '真っ暗な迷路。どこから襲われるかわからない。', weight: 2, dark: true,
    lighting: { ambient: 0x2a2a4a, ambientIntensity: 0.9, fog: 0x000000, torchColor: 0x9ab8ff, fogNear: 2, fogFar: 15 } },
  vault: { name: '宝物庫', desc: '宝箱がいくつも眠る部屋。番人がいる。', weight: 1.2,
    lighting: { ambient: 0xc8b070, ambientIntensity: 3.2, fog: 0x1a1408, torchColor: 0xffd060 } },
  nest: { name: '巣穴', desc: '魔物がひしめく巣。奥に女王がいる。', weight: 2,
    lighting: { ambient: 0x7a9a6a, ambientIntensity: 3.0, fog: 0x0a140a, torchColor: 0x9aff6a } },
};
// 深さごとの亀裂の主の候補
export const RIFT_BOSSES = {
  1: ['wolf', 'goblin', 'ghoul', 'gnome'],
  2: ['moon_bear', 'saber_tiger', 'werewolf', 'death_fiend', 'golem', 'sandworm', 'hobgoblin', 'dullahan'],
  3: ['owlbear', 'half_troll', 'cannibal_tree', 'dryad', 'orc_warrior', 'dullahan'],
  4: ['yeti', 'ice_golem', 'frost_wolf'],
  5: ['magma_golem', 'hellhound', 'salamander'],
  6: ['fallen_knight', 'gargoyle', 'lich'],
  7: ['griffon', 'treant', 'storm_spirit', 'harpy'],
};
export const RIFT_BASE_ID = 200;
export const riftFloorId = (depth, kind) => RIFT_BASE_ID + depth * 10 + Object.keys(RIFT_KINDS).indexOf(kind);
// その深さの普通の魔物（亀裂の中に出る）
function depthMonsters(depth) {
  const out = new Map();
  for (const f of FLOORS) {
    if (f.depth !== depth || f.isSpecialRift || f.test || !f.regions) continue;
    for (const r of Object.values(f.regions)) for (const [id, w, rare] of r.monsters ?? []) if (!rare && !MONSTERS[id].human) out.set(id, (out.get(id) ?? 0) + w);
  }
  return [...out.entries()];
}
for (let depth = 1; depth <= 7; depth++) {
  const mons = depthMonsters(depth);
  Object.entries(RIFT_KINDS).forEach(([kind, K], k) => {
    const bosses = RIFT_BOSSES[depth];
    FLOORS.push({
      id: RIFT_BASE_ID + depth * 10 + k, depth, riftKind: kind,
      name: `次元の亀裂（${K.name}）`, description: K.desc,
      isSpecialRift: true, timeMode: 'stopped',
      generator: 'riftRoom', genOpt: { layout: kind }, theme: 'rift',
      nextPortalSpawnRate: 0, prevPortalSpawnRate: 0, riftPortalSpawnRate: 0,
      regions: { main: { name: `次元の亀裂（${K.name}）`, group: kind === 'nest' ? [2, 4] : kind === 'halls' ? [2, 3] : [1, 2], monsters: mons } },
      bossPool: bosses, bossMonster: 'X',
      gradeUp: 1,
      lighting: K.lighting, dark: !!K.dark,
    });
  });
}
// 階層の深さに合った亀裂を 1 つ選ぶ
export function pickRift(depth, rnd = Math.random) {
  const d = Math.max(1, Math.min(7, depth));
  const list = Object.entries(RIFT_KINDS);
  let x = rnd() * list.reduce((s, [, K]) => s + K.weight, 0);
  for (const [kind, K] of list) if ((x -= K.weight) <= 0) return riftFloorId(d, kind);
  return riftFloorId(d, 'arena');
}
// 宝物庫の宝箱の中身（深さで良くなる）
export const CHEST = {
  stones: [3, 7],                                // 魔石の数（亀裂の深さの魔物の等級 + 0〜1 等級上）
  potion: 0.5, hiPotion: 0.15,
  mats: [['jeweled_ring', 0.3], ['gold_emblem', 0.12], ['ancient_orb', 0.04], ['star_iron', 0.05]],
  accessory: 0.12,                               // 装身具（まだ持っていない物から）
};

// ------------------------------------------------------------------ 装備・道具の追加
Object.assign(HUB, {
  hiPotion: { name: '上級回復薬', description: '最大 HP をすべて回復する。回復薬を切らしたときに使う。', price: 150, heal: 1.0, max: 2, needDepth: 3 },
  // 危険な場所の対策の道具（危険な場所に入ると自動で使い、その中にいる間 hours 時間（ゲーム内）効く）
  warmDrink: { name: '火酒', description: '吹雪の中に入ると自動で飲み、12 時間（ゲーム内）体を温める。', price: 60, max: 5, hours: 12, needDepth: 4 },
  fireSalve: { name: '耐火の軟膏', description: '溶岩の熱気の中に入ると自動で塗り、12 時間（ゲーム内）熱を 4 分の 1 に抑える。', price: 120, max: 5, hours: 12, needDepth: 5 },
  holyWater: { name: '清めの水', description: '呪われた地に入ると自動で振りかけ、12 時間（ゲーム内）呪いを退ける。', price: 180, max: 5, hours: 12, needDepth: 6 },
  accessorySlots: 2,
});
// 装身具（2 つまで身に着けられる。効果の書き方はパッシブと同じ）。inShop：商店で売る（needDepth まで到達すると並ぶ）。それ以外は宝箱・亀裂の主から
export const ACCESSORIES = {
  ring_power: { name: '力の指輪', description: '攻撃力 +8。', price: 600, inShop: true, attackFlat: 8 },
  ring_life: { name: '命の指輪', description: '最大HP +40。', price: 600, inShop: true, hpFlat: 40 },
  charm_stamina: { name: '持久の護符', description: 'スタミナの回復 +30%。', price: 500, inShop: true, staminaRegenMultiplier: 1.3 },
  boots_swift: { name: '疾風の長靴', description: '移動速度 +8%。', price: 900, inShop: true, needDepth: 2, moveSpeedMultiplier: 1.08 },
  amulet_guard: { name: '守りの護符', description: '受けるダメージ -8%。', price: 1200, inShop: true, needDepth: 3, damageTakenMultiplier: 0.92 },
  ring_crit: { name: '鷹の目の指輪', description: '会心率 +7%。', price: 1400, inShop: true, needDepth: 3, critBonus: 0.07 },
  lantern_fairy: { name: '妖精のランタン', description: '暗闇でも少し先まで見える。', price: 1500, inShop: true, needDepth: 2, darkSight: true },
  talisman_cold: { name: '雪除けの護符', description: '寒さに強くなる（吹雪の中でも弱らない）。', price: 1600, inShop: true, needDepth: 4, coldResist: true },
  talisman_fire: { name: '火除けの護符', description: '熱に強くなる（溶岩の熱を 4 分の 1 に抑える）。', price: 2600, inShop: true, needDepth: 5, heatResist: true },
  talisman_holy: { name: '聖印', description: '呪いに強くなる（呪われた地で HP が削られない）。', price: 3600, inShop: true, needDepth: 6, curseResist: true },
  cloak_wind: { name: '風切りの外套', description: '突風に押されなくなる。', price: 4800, inShop: true, needDepth: 7, windResist: true },
  ring_reach: { name: '長腕の指輪', description: '攻撃の届く距離 +0.4m。', price: 2000, reach: 0.4 },
  band_regen: { name: '再生の腕輪', description: '毎秒、最大HP の 0.3% を回復する。', price: 3000, hpRegen: 0.003 },
  fang_vamp: { name: '吸血の牙', description: '与えたダメージの 3% だけ HP を回復する。', price: 2500, lifeSteal: 0.03 },
  gauntlet_ogre: { name: '鬼の籠手', description: '近接攻撃のダメージ +12%。', price: 3500, meleeDamageMultiplier: 1.12 },
  soul_gem: { name: '魂の宝珠', description: '魂の器 +1。', price: 6000, capacityBonus: 1 },
  crown_king: { name: '亡国の王冠', description: '攻撃力 +20、最大HP +60。', price: 8000, attackFlat: 20, hpFlat: 60 },
};
// 魂の器はレベルでも大きくなる（capacityEvery レベルごとに +1）
export const SOUL = { capacityEvery: 3 };
Object.assign(NEW_GAME, {
  hiPotions: 0, warmDrink: 0, fireSalve: 0, holyWater: 0,
  accessories: [],     // 持っている装身具 ID
  equipped: [],        // 身に着けている装身具 ID（最大 HUB.accessorySlots）
  achievements: {},    // 解除した実績 { id: 解除した周期 }
  riftClears: 0, riftKinds: {}, chests: 0, bossKills: 0, goldEarned: 0, crafts: 0,
  temper: 0, ward: 0,
});
RECIPES.push(
  { id: 'warmDrink', name: '火酒', makes: 'warmDrink', needs: { animal_fat: 1, frost_crystal: 1 }, desc: '霜の結晶で冷やし固めた獣脂を酒に溶かす。吹雪に備える。' },
  { id: 'fireSalve', name: '耐火の軟膏', makes: 'fireSalve', needs: { salamander_scale: 1, tree_sap: 1 }, desc: '火蜥蜴の鱗を樹液で練る。溶岩の熱を防ぐ。' },
  { id: 'holyWater', name: '清めの水', makes: 'holyWater', needs: { glow_moss: 2, spirit_shard: 1 }, desc: '光苔と霊のかけらで水を清める。呪いを退ける。' },
  { id: 'temper', name: '溶岩で焼き入れ', makes: 'temper', stat: 'attack', needs: { magma_core: 2, ore_chunk: 2 }, max: 5, bonus: 8, desc: '溶岩の核の熱で刃を焼き入れる。攻撃力 +8（5 回まで）。' },
  { id: 'ward', name: '騎士の紋章を縫い込む', makes: 'ward', stat: 'hp', needs: { knight_crest: 2, frost_crystal: 2 }, max: 5, bonus: 25, desc: '騎士の紋章の加護を防具に移す。最大 HP +25（5 回まで）。' },
);
LORE.push(
  { id: 'lore_fourth', title: '凍てつく峡谷', price: 300, unlock: { deepest: 4 },
    text: '第4層は氷に閉ざされた峡谷である。吹雪の吹き荒れる谷では体が冷え、息が続かず足も鈍る。' +
          '火酒を持っていけば、吹雪に入ったとき自動で飲んで体を温められる。寒さに強い精髄や雪除けの護符があれば、それも要らない。' },
  { id: 'lore_fifth', title: '灼熱の坑道', price: 500, unlock: { deepest: 5 },
    text: '第5層には溶岩が流れている。溶岩の上に立てば、どんな蛮族でも数秒で焼け死ぬ。耐火の軟膏か、熱に強い精髄・護符で熱を抑えよ。' +
          'まれに溶岩竜が現れる。その精髄は竜の鱗を体に宿すという。' },
  { id: 'lore_sixth', title: '沈んだ王都', price: 800, unlock: { deepest: 6 },
    text: '第6層は迷宮に呑まれた王都の廃墟。呪われた区画では、命が少しずつ吸い取られていく。清めの水か聖印で呪いを退けよ。' +
          '影やリッチの霊体には剣が効かない。精髄の技か、霊触の力が要る。' },
  { id: 'lore_seventh', title: '天空の庭園', price: 1200, unlock: { deepest: 7 },
    text: '第7層は雲の上に浮かぶ庭園。風の回廊では突風に体ごと押し流される。風切りの外套があれば踏みとどまれる。' +
          '空を統べる天竜は、ここで最も強い存在だという。' },
  { id: 'lore_rifts', title: '亀裂の種類', price: 400, unlock: { riftClears: 3 },
    text: '次元の亀裂は入るまで中がわからない。闘技場・連なる広間・闇の迷い路・宝物庫・巣穴の五つが知られている。' +
          '宝物庫の宝箱には、装身具や貴重な宝が眠っていることがある。どの亀裂も、主を倒せば踏破となる。' },
  { id: 'lore_accessory', title: '装身具', price: 200,
    text: '指輪や護符は二つまで身に着けられる。商店に並ぶ物のほか、亀裂の宝箱や主からしか手に入らない品もある（魂の宝珠は魂の器を広げる）。' },
);

// ------------------------------------------------------------------ 実績
// type: kills（倒した魔物の合計）/ species（倒した魔物の種類）/ killsOf（ids のどれかを n 体）/ deepest（到達した深さ）/
//   essences（吸収した精髄の数）/ riftClears（亀裂の踏破）/ riftKinds（踏破した亀裂の種類）/ chests（開けた宝箱）/ bossKills（亀裂の主）/
//   goldEarned（稼いだゴールドの合計）/ level / crafts（工房で作った回数）/ runs（探索の回数）/ weapon・armor（装備の段階）/ accessories（集めた装身具）/
//   lore（読んだ古文書）/ capacity（魂の器）
// reward: 解除したときにもらえるゴールド
const RAIDER_IDS = ['raider_sword', 'raider_archer', 'raider_dwarf', 'raider_boss'];
export const ACHIEVEMENTS = [
  { id: 'kill10', name: '駆け出しの狩人', desc: '魔物を 10 体倒す', type: 'kills', n: 10, reward: 30 },
  { id: 'kill100', name: '一人前の狩人', desc: '魔物を 100 体倒す', type: 'kills', n: 100, reward: 150 },
  { id: 'kill500', name: '熟練の狩人', desc: '魔物を 500 体倒す', type: 'kills', n: 500, reward: 600 },
  { id: 'kill2000', name: '魔物殺し', desc: '魔物を 2000 体倒す', type: 'kills', n: 2000, reward: 2500 },
  { id: 'kill5000', name: '迷宮の災厄', desc: '魔物を 5000 体倒す', type: 'kills', n: 5000, reward: 8000 },
  { id: 'species5', name: '魔物図鑑・初版', desc: '5 種類の魔物を倒す', type: 'species', n: 5, reward: 50 },
  { id: 'species15', name: '魔物図鑑・増補', desc: '15 種類の魔物を倒す', type: 'species', n: 15, reward: 200 },
  { id: 'species30', name: '魔物学者', desc: '30 種類の魔物を倒す', type: 'species', n: 30, reward: 800 },
  { id: 'species50', name: '魔物博士', desc: '50 種類の魔物を倒す', type: 'species', n: 50, reward: 3000 },
  { id: 'species70', name: '生ける図鑑', desc: '70 種類の魔物を倒す', type: 'species', n: 70, reward: 9000 },
  { id: 'depth2', name: '第2層へ', desc: '第2層に到達する', type: 'deepest', n: 2, reward: 50 },
  { id: 'depth3', name: '巡礼者', desc: '第3層に到達する', type: 'deepest', n: 3, reward: 150 },
  { id: 'depth4', name: '氷の峡谷へ', desc: '第4層に到達する', type: 'deepest', n: 4, reward: 400 },
  { id: 'depth5', name: '灼熱を越えて', desc: '第5層に到達する', type: 'deepest', n: 5, reward: 900 },
  { id: 'depth6', name: '王都の探索者', desc: '第6層に到達する', type: 'deepest', n: 6, reward: 2000 },
  { id: 'depth7', name: '天空に至る者', desc: '第7層に到達する', type: 'deepest', n: 7, reward: 5000 },
  { id: 'ess1', name: '魂の目覚め', desc: '精髄を 1 つ吸収する', type: 'essences', n: 1, reward: 50 },
  { id: 'ess3', name: '魂の器を満たす', desc: '精髄を 3 つ吸収する', type: 'essences', n: 3, reward: 200 },
  { id: 'ess6', name: '精髄使い', desc: '精髄を 6 つ吸収する', type: 'essences', n: 6, reward: 1000 },
  { id: 'cap10', name: '広がる魂', desc: '魂の器を 10 にする', type: 'capacity', n: 10, reward: 800 },
  { id: 'rift1', name: '亀裂を越えて', desc: '次元の亀裂を 1 回踏破する（亀裂の主を倒す）', type: 'riftClears', n: 1, reward: 100 },
  { id: 'rift10', name: '亀裂狩り', desc: '次元の亀裂を 10 回踏破する', type: 'riftClears', n: 10, reward: 1000 },
  { id: 'rift30', name: '次元を渡る者', desc: '次元の亀裂を 30 回踏破する', type: 'riftClears', n: 30, reward: 4000 },
  { id: 'riftAll', name: '亀裂の全貌', desc: '五種類すべての亀裂を踏破する', type: 'riftKinds', n: 5, reward: 1500 },
  { id: 'chest1', name: '宝探し', desc: '宝箱を 1 つ開ける', type: 'chests', n: 1, reward: 50 },
  { id: 'chest20', name: '宝物庫荒らし', desc: '宝箱を 20 個開ける', type: 'chests', n: 20, reward: 800 },
  { id: 'boss5', name: '主殺し', desc: '亀裂の主を 5 体倒す', type: 'bossKills', n: 5, reward: 500 },
  { id: 'raider1', name: '返り討ち', desc: '略奪者を 1 人倒す', type: 'killsOf', ids: RAIDER_IDS, n: 1, reward: 80 },
  { id: 'raider20', name: '略奪者狩り', desc: '略奪者を 20 人倒す', type: 'killsOf', ids: RAIDER_IDS, n: 20, reward: 800 },
  { id: 'orcLord', name: '災厄を討つ', desc: 'オークロードを倒す', type: 'killsOf', ids: ['orc_lord'], n: 1, reward: 3000 },
  { id: 'frostGiant', name: '巨人殺し', desc: '霜の巨人を倒す', type: 'killsOf', ids: ['frost_giant'], n: 1, reward: 2000 },
  { id: 'lavaDrake', name: '竜殺し', desc: '溶岩竜を倒す', type: 'killsOf', ids: ['lava_drake'], n: 1, reward: 5000 },
  { id: 'ghostKing', name: '亡国の終わり', desc: '亡霊王を倒す', type: 'killsOf', ids: ['ghost_king'], n: 1, reward: 8000 },
  { id: 'skyDragon', name: '天を落とす者', desc: '天竜を倒す', type: 'killsOf', ids: ['sky_dragon'], n: 1, reward: 20000 },
  { id: 'abyss4', name: '深淵を覗く者', desc: '深淵の魔物を 4 種類すべて倒す', type: 'speciesOf', ids: ['abyss_goblin', 'abyss_ghoul', 'abyss_gnome', 'abyss_wolf'], n: 4, reward: 1500 },
  { id: 'gold1k', name: '小銭稼ぎ', desc: '合計 1,000 ゴールド稼ぐ', type: 'goldEarned', n: 1000, reward: 50 },
  { id: 'gold10k', name: '商売上手', desc: '合計 10,000 ゴールド稼ぐ', type: 'goldEarned', n: 10000, reward: 500 },
  { id: 'gold100k', name: '大富豪', desc: '合計 100,000 ゴールド稼ぐ', type: 'goldEarned', n: 100000, reward: 5000 },
  { id: 'lv5', name: '成長', desc: 'レベル 5 になる', type: 'level', n: 5, reward: 100 },
  { id: 'lv15', name: '歴戦', desc: 'レベル 15 になる', type: 'level', n: 15, reward: 800 },
  { id: 'lv30', name: '英雄', desc: 'レベル 30 になる', type: 'level', n: 30, reward: 5000 },
  { id: 'craft5', name: '工房の常連', desc: '工房で 5 回作る', type: 'crafts', n: 5, reward: 80 },
  { id: 'craft30', name: '職人', desc: '工房で 30 回作る', type: 'crafts', n: 30, reward: 600 },
  { id: 'runs10', name: '迷宮通い', desc: '迷宮に 10 回出発する', type: 'runs', n: 10, reward: 150 },
  { id: 'runs50', name: '迷宮暮らし', desc: '迷宮に 50 回出発する', type: 'runs', n: 50, reward: 1000 },
  { id: 'weapon4', name: '名剣を手に', desc: '武器を黒鋼の大剣以上にする', type: 'weapon', n: 3, reward: 300 },
  { id: 'weapon8', name: '星を断つ剣', desc: '武器を星鉄の大剣にする', type: 'weapon', n: 7, reward: 10000 },
  { id: 'armor4', name: '堅牢', desc: '防具を鱗の鎧以上にする', type: 'armor', n: 3, reward: 300 },
  { id: 'armor8', name: '不落の鎧', desc: '防具を星鋼の鎧にする', type: 'armor', n: 7, reward: 10000 },
  { id: 'acc3', name: '装身具集め', desc: '装身具を 3 つ集める', type: 'accessories', n: 3, reward: 300 },
  { id: 'acc10', name: '宝飾の収集家', desc: '装身具を 10 個集める', type: 'accessories', n: 10, reward: 3000 },
  { id: 'lore5', name: '古文書の読み手', desc: '古文書を 5 冊読む', type: 'lore', n: 5, reward: 150 },
  { id: 'lore15', name: '迷宮の学者', desc: '古文書を 15 冊読む', type: 'lore', n: 15, reward: 1500 },
];
// 実績の進み具合（今の値）
export function achievementValue(s, a) {
  const kills = s.kills ?? {};
  const monsterIds = Object.keys(kills).filter(id => !MONSTERS[id]?.human && kills[id] > 0);
  switch (a.type) {
    case 'kills': return monsterIds.reduce((n, id) => n + kills[id], 0);
    case 'species': return monsterIds.length;
    case 'killsOf': return a.ids.reduce((n, id) => n + (kills[id] ?? 0), 0);
    case 'speciesOf': return a.ids.filter(id => (kills[id] ?? 0) > 0).length;
    case 'deepest': return s.deepest ?? 1;
    case 'essences': return (s.absorbed ?? []).length;
    case 'capacity': return soulCapacity(s);
    case 'riftClears': return s.riftClears ?? 0;
    case 'riftKinds': return Object.keys(s.riftKinds ?? {}).length;
    case 'chests': return s.chests ?? 0;
    case 'bossKills': return s.bossKills ?? 0;
    case 'goldEarned': return s.goldEarned ?? 0;
    case 'level': return s.level ?? 1;
    case 'crafts': return s.crafts ?? 0;
    case 'runs': return s.runs ?? 0;
    case 'weapons': return (s.weapons ?? []).length;
    case 'armors': return (s.armors ?? []).length;
    case 'forged': return s.forged ?? 0;
    case 'recipes': return Object.keys(s.recipes ?? {}).length;
    case 'legend': return (s.weapons ?? []).includes('sky_hammer') || (s.armors ?? []).includes('dragon_king_armor') ? 1 : 0;
    case 'accessories': return (s.accessories ?? []).length;
    case 'lore': return (s.lore ?? []).length;
    default: return 0;
  }
}
// 新しく条件を満たした実績を解除してゴールドを渡す。解除した実績の一覧を返す
export function checkAchievements(s) {
  s.achievements ??= {};
  const got = [];
  for (const a of ACHIEVEMENTS) {
    if (s.achievements[a.id]) continue;
    if (achievementValue(s, a) >= a.n) {
      s.achievements[a.id] = s.cycle ?? 1;
      s.gold = (s.gold ?? 0) + a.reward;
      got.push(a);
    }
  }
  return got;
}
// 魂の器：種族の基本 + レベル + 精髄・装身具のボーナス
export function soulCapacity(s) {
  const race = RACES[s.race ?? 'barbarian'];
  const bonus = [...(s.absorbed ?? []).map(id => PASSIVES[ESSENCES[id]?.passiveSkill]), ...(s.equipped ?? []).map(id => ACCESSORIES[id])]
    .reduce((n, e) => n + (e?.capacityBonus ?? 0), 0);
  return race.soulCapacity + Math.floor(((s.level ?? 1) - 1) / SOUL.capacityEvery) + bonus;
}

// ====================================================================== 武器・防具（種類を集めて付け替える）
// 武器の型：攻撃の倍率（mult）・攻撃の間隔（speed：大きいほど遅い）・届く距離（reach m）・攻撃の幅（arc °）・体勢を崩す力（poise）・会心（crit）
export const WEAPON_TYPES = {
  greatsword: { name: '大剣', mult: 1.0, speed: 1.0, reach: 0, arc: 110, desc: '扱いやすい標準の型。' },
  axe: { name: '大斧', mult: 1.18, speed: 1.2, reach: 0.1, arc: 140, poise: 1.3, desc: '重く遅いが、広く薙ぎ払い体勢を崩しやすい。' },
  hammer: { name: '戦槌', mult: 1.35, speed: 1.4, reach: -0.1, arc: 90, poise: 1.9, desc: 'とても遅いが一撃が重く、体勢を大きく崩す。' },
  spear: { name: '長槍', mult: 0.92, speed: 0.95, reach: 1.0, arc: 45, desc: '狭いが遠くまで届く。間合いの外から突ける。' },
  sabre: { name: '曲刀', mult: 0.72, speed: 0.65, reach: -0.2, arc: 120, crit: 0.05, desc: '軽く速い。手数と会心で押す。' },
};
// 武器：attack 攻撃力の加算 / 特殊効果はパッシブと同じ書き方（critBonus・lifeSteal・pierce・ghostTouch・coldResist など）
//  入手：price があれば商店（needDepth に到達すると並ぶ）。recipe があれば鍛冶場で作る
//  recipe: { mats: 渡す素材, gold: 手間賃, unlock: 設計図が見つかる場所（deepest 深さ / kills 落とす魔物 / riftClears 亀裂）, price: 0 なら最初から作れる }
//  設計図は売っておらず、魔物がまれに落とすか宝箱から見つかる（BLUEPRINT / CHEST.blueprint）
const W = (name, type, attack, o = {}) => ({ name, type, attack, ...o });
export const WEAPONS = {
  // ---- 浅い層
  iron_sword: W('鉄の大剣', 'greatsword', 0, { desc: '旅立ちのときから使っている大剣。' }),
  steel_sword: W('鋼の大剣', 'greatsword', 6, { price: 120 }),
  iron_axe: W('鉄の大斧', 'axe', 5, { price: 150 }),
  iron_hammer: W('鉄の戦槌', 'hammer', 6, { price: 180 }),
  hunting_spear: W('狩猟の長槍', 'spear', 4, { price: 140 }),
  bone_cleaver: W('骨の曲刀', 'sabre', 4, { recipe: { mats: { bone_shard: 6, beast_fang: 3 }, gold: 40, price: 0 }, desc: '骨を削り出した軽い刀。' }),
  fang_axe: W('牙の大斧', 'axe', 11, { critBonus: 0.04, recipe: { mats: { beast_fang: 8, hard_bark: 2, ore_chunk: 2 }, gold: 120, price: 150, unlock: { kills: 'giant_wolf', count: 5 } }, desc: '大牙を刃に埋めた斧。会心 +4%。' }),
  // ---- 第2〜3層
  fine_sword: W('業物の大剣', 'greatsword', 14, { price: 320, needDepth: 2 }),
  war_axe: W('戦斧', 'axe', 14, { price: 380, needDepth: 2 }),
  spiked_hammer: W('棘の戦槌', 'hammer', 16, { price: 420, needDepth: 2 }),
  knight_spear: W('騎兵の長槍', 'spear', 12, { price: 360, needDepth: 2 }),
  twin_sabre: W('双刃の曲刀', 'sabre', 10, { price: 350, needDepth: 2, critBonus: 0.05, desc: '会心 +5%。' }),
  veteran_greatsword: W('歴戦の大剣', 'greatsword', 22, { recipe: { mats: { veteran_blade: 2, ore_chunk: 4 }, gold: 200, price: 200, unlock: { deepest: 2 } }, desc: '略奪者の鋼剣を打ち直した大剣。' }),
  bark_maul: W('古樹の大槌', 'hammer', 20, { poiseDamage: 1.2, recipe: { mats: { hard_bark: 8, tree_sap: 4, stone_core: 2 }, gold: 250, price: 250, unlock: { deepest: 3 } }, desc: '硬い樹皮を幾重にも巻いた槌。体勢崩し +20%。' }),
  spirit_sabre: W('霊刃の曲刀', 'sabre', 16, { ghostTouch: true, recipe: { mats: { spirit_shard: 4, spirit_dust: 6, ore_chunk: 4 }, gold: 300, price: 300, unlock: { kills: 'wraith', count: 10 } }, desc: '霊体も斬れる。' }),
  orc_cleaver: W('オークの首斬り斧', 'axe', 24, { lowHpDamage: 1.25, recipe: { mats: { orc_trophy: 6, rusty_blade: 4 }, gold: 300, price: 300, unlock: { kills: 'orc_warrior', count: 20 } }, desc: 'HP 30% 以下で与ダメージ +25%。' }),
  // ---- 第3〜4層
  blacksteel_sword: W('黒鋼の大剣', 'greatsword', 26, { price: 800, needDepth: 3 }),
  heavy_glaive: W('重薙刀', 'spear', 24, { price: 900, needDepth: 3, poiseDamage: 1.2, desc: '体勢崩し +20%。' }),
  master_greatsword: W('名工の大剣', 'greatsword', 34, { critBonus: 0.05, recipe: { mats: { master_blade: 1, veteran_blade: 1, ore_chunk: 6 }, gold: 600, price: 600, unlock: { deepest: 3 } }, desc: '名工の魔剣を芯にした大剣。会心 +5%。' }),
  frost_axe: W('氷牙の大斧', 'axe', 38, { coldResist: true, recipe: { mats: { ice_fang: 6, frost_crystal: 6, ore_chunk: 4 }, gold: 800, price: 700, unlock: { deepest: 4 } }, desc: '持つ者を寒さから守る。' }),
  frost_spear: W('霜の長槍', 'spear', 34, { critBonus: 0.05, recipe: { mats: { frost_crystal: 8, ice_fang: 3 }, gold: 700, price: 600, unlock: { kills: 'frost_wolf', count: 15 } }, desc: '会心 +5%。' }),
  mithril_sword: W('ミスリルの大剣', 'greatsword', 42, { price: 1800, needDepth: 4 }),
  mithril_sabre: W('ミスリルの曲刀', 'sabre', 32, { price: 1900, needDepth: 4, critBonus: 0.06, desc: '会心 +6%。' }),
  // ---- 第5層
  magma_hammer: W('溶岩の戦槌', 'hammer', 60, { heatResist: true, recipe: { mats: { magma_core: 6, salamander_scale: 4, stone_core: 6 }, gold: 1800, price: 1500, unlock: { deepest: 5 } }, desc: '熱に強くなる。' }),
  salamander_sabre: W('火蜥蜴の曲刀', 'sabre', 46, { critBonus: 0.08, recipe: { mats: { salamander_scale: 8, magma_core: 2 }, gold: 1500, price: 1200, unlock: { kills: 'salamander', count: 20 } }, desc: '会心 +8%。' }),
  dragonbone_sword: W('竜骨の大剣', 'greatsword', 62, { price: 4000, needDepth: 5 }),
  // ---- 第6層
  knight_lance: W('堕ちた騎士の槍', 'spear', 70, { pierce: 8, recipe: { mats: { knight_crest: 6, cursed_bone: 6 }, gold: 3500, price: 3000, unlock: { deepest: 6 } }, desc: '敵の防御を 8 無視する。' }),
  soul_reaper: W('魂刈りの大斧', 'axe', 86, { lifeSteal: 0.04, ghostTouch: true, recipe: { mats: { cursed_bone: 10, spirit_shard: 6, knight_crest: 2 }, gold: 4500, price: 4000, unlock: { kills: 'lich', count: 10 } }, desc: '吸血 4%・霊体も斬れる。' }),
  spiritsilver_sword: W('精霊銀の大剣', 'greatsword', 88, { price: 9000, needDepth: 6 }),
  holy_sword: W('聖銀の大剣', 'greatsword', 95, { curseResist: true, ghostTouch: true, recipe: { mats: { knight_crest: 8, spirit_shard: 8, star_iron: 1 }, gold: 6000, price: 5000, unlock: { riftClears: 10 } }, desc: '呪いを退け、霊体も斬れる。' }),
  // ---- 第7層
  storm_spear: W('嵐の長槍', 'spear', 105, { moveSpeedMultiplier: 1.08, recipe: { mats: { storm_crystal: 8, griffon_feather: 6 }, gold: 9000, price: 8000, unlock: { deepest: 7 } }, desc: '移動速度 +8%。' }),
  griffon_sabre: W('天翼の曲刀', 'sabre', 92, { critBonus: 0.1, windResist: true, recipe: { mats: { griffon_feather: 10, storm_crystal: 4 }, gold: 8000, price: 7000, unlock: { kills: 'griffon', count: 5 } }, desc: '会心 +10%・突風に押されない。' }),
  stariron_sword: W('星鉄の大剣', 'greatsword', 120, { recipe: { mats: { star_iron: 4, storm_crystal: 4, dragon_scale: 1 }, gold: 15000, price: 12000, unlock: { deepest: 7 } }, desc: '星から落ちた鉄で鍛えた大剣。' }),
  dragon_slayer: W('竜殺しの大剣', 'greatsword', 140, { critBonus: 0.06, heatResist: true, recipe: { mats: { dragon_scale: 4, star_iron: 3, magma_core: 6 }, gold: 25000, price: 15000, unlock: { kills: 'lava_drake', count: 1 } }, desc: '会心 +6%・熱に強くなる。' }),
  sky_hammer: W('天雷の戦槌', 'hammer', 160, { pierce: 10, recipe: { mats: { storm_crystal: 10, star_iron: 3, dragon_scale: 2 }, gold: 30000, price: 20000, unlock: { kills: 'sky_dragon', count: 1 } }, desc: '天竜を討った者だけが作れる。防御を 10 無視する。' }),
};
// 防具：hp 最大HP の加算 / guard 受けるダメージの倍率 / 特殊効果（moveSpeedMultiplier・staminaRegenMultiplier・flinchMultiplier・各耐性など）
const A = (name, hp, guard, o = {}) => ({ name, hp, guard, ...o });
export const ARMORS = {
  rough_fur: A('粗末な毛皮', 0, 1, { desc: '旅立ちのときから着ている毛皮。' }),
  leather: A('革の鎧', 20, 0.92, { price: 100 }),
  chain: A('鎖帷子', 45, 0.85, { price: 280, moveSpeedMultiplier: 0.97 }),
  beast_coat: A('獣王の毛皮', 30, 0.9, { moveSpeedMultiplier: 1.05, staminaRegenMultiplier: 1.15, recipe: { mats: { fine_hide: 4, beast_hide: 6 }, gold: 120, price: 120 }, desc: '軽い。移動 +5%・スタミナ回復 +15%。' }),
  bone_armor: A('骨の鎧', 40, 0.88, { flinchMultiplier: 0.8, recipe: { mats: { bone_shard: 12, cursed_cloth: 3 }, gold: 150, price: 150, unlock: { deepest: 2 } }, desc: '怯みにくい。' }),
  shell_armor: A('甲殻の鎧', 90, 0.78, { moveSpeedMultiplier: 0.95, recipe: { mats: { shell_plate: 6, sand_crystal: 4 }, gold: 400, price: 400, unlock: { kills: 'sandworm', count: 10 } }, desc: '硬いが重い。' }),
  veteran_mail: A('歴戦の鎖鎧', 95, 0.8, { recipe: { mats: { veteran_mail: 2, beast_hide: 4 }, gold: 300, price: 300, unlock: { deepest: 2 } } }),
  scale: A('鱗の鎧', 80, 0.8, { price: 750, needDepth: 3 }),
  master_plate: A('名工の重鎧', 140, 0.74, { moveSpeedMultiplier: 0.94, recipe: { mats: { master_armor: 1, veteran_mail: 1, ore_chunk: 6 }, gold: 800, price: 700, unlock: { deepest: 3 } } }),
  plate: A('板金鎧', 125, 0.76, { price: 1700, needDepth: 4, moveSpeedMultiplier: 0.95 }),
  frost_fur: A('氷原の毛皮鎧', 130, 0.78, { coldResist: true, recipe: { mats: { frost_crystal: 6, beast_hide: 8, ice_fang: 2 }, gold: 1000, price: 800, unlock: { deepest: 4 } }, desc: '寒さに強くなる。' }),
  mithril_chain: A('ミスリルの鎖鎧', 180, 0.72, { price: 3800, needDepth: 5 }),
  salamander_mail: A('火蜥蜴の鱗鎧', 190, 0.72, { heatResist: true, recipe: { mats: { salamander_scale: 8, magma_core: 3 }, gold: 2200, price: 1800, unlock: { deepest: 5 } }, desc: '熱に強くなる。' }),
  knight_armor: A('騎士の甲冑', 240, 0.68, { moveSpeedMultiplier: 0.93, flinchMultiplier: 0.6, recipe: { mats: { knight_crest: 8, cursed_bone: 6 }, gold: 4000, price: 3500, unlock: { deepest: 6 } }, desc: '重いが怯みにくい。' }),
  dragon_armor: A('竜鱗の鎧', 250, 0.68, { price: 8500, needDepth: 6 }),
  holy_vestment: A('聖騎士の鎧', 230, 0.7, { curseResist: true, hpRegen: 0.002, recipe: { mats: { knight_crest: 6, spirit_shard: 10, star_iron: 1 }, gold: 5000, price: 4500, unlock: { riftClears: 10 } }, desc: '呪いを退け、少しずつ傷が癒える。' }),
  sky_mail: A('天翼の軽鎧', 220, 0.74, { moveSpeedMultiplier: 1.08, windResist: true, recipe: { mats: { griffon_feather: 10, storm_crystal: 4 }, gold: 8000, price: 7000, unlock: { deepest: 7 } }, desc: '軽い。移動 +8%・突風に押されない。' }),
  star_armor: A('星鋼の鎧', 340, 0.64, { recipe: { mats: { star_iron: 4, dragon_scale: 2 }, gold: 18000, price: 14000, unlock: { deepest: 7 } } }),
  dragon_king_armor: A('竜王の鎧', 400, 0.6, { heatResist: true, hpMultiplier: 1.1, recipe: { mats: { dragon_scale: 6, star_iron: 3 }, gold: 30000, price: 20000, unlock: { kills: 'sky_dragon', count: 1 } }, desc: '天竜の鱗の鎧。最大HP +10%・熱に強くなる。' }),
};
// 装備の一覧（種類ごと）
export const GEAR = { weapon: WEAPONS, armor: ARMORS };
// 設計図（レシピ）：買うことはできず、魔物がまれに落とすか、宝箱から見つかる。
// recipe.price が 0 の装備だけは最初から作り方を知っている。
// recipe.unlock は「どこで見つかるか」を表す：
//   kills: その魔物が落とす（宝箱では亀裂の宝箱からだけ）
//   deepest: その階層より深くの魔物・宝箱から
//   riftClears: 次元の亀裂の宝箱・亀裂の主から
//   なし: どの階層の魔物・宝箱からも
export const BLUEPRINT = {
  named: 0.04,       // 名指しの魔物（unlock.kills）が落とす確率
  namedBoss: 0.6,    // 名指しの魔物が主（ボス）のとき
  general: 0.006,    // ほかの魔物が、その階層で見つかる設計図を落とす確率
  boss: 0.12,        // 主（ボス）の場合
};
export function blueprintSource(r) {
  const u = r.unlock ?? {};
  if (u.kills) return `${MONSTERS[u.kills].name}がまれに落とす（次元の亀裂の宝箱からも）`;
  if (u.deepest) return `第${u.deepest}層より深くの魔物・宝箱がまれに落とす`;
  if (u.riftClears) return '次元の亀裂の宝箱・亀裂の主がまれに落とす';
  return 'どこかの魔物・宝箱がまれに落とす';
}
// 設計図の格（宝箱から出てよい深さ）：設計図の値打ちで決める
const recipeTier = r => [200, 400, 900, 1500, 3000, 5000].filter(v => r.price > v).length + 1;
// まだ持っていない設計図のうち、ここで見つかり得るもの
//   named: この魔物が名指しで落とすもの / general: この場所の魔物・宝箱から見つかるもの
export function blueprintCandidates(s, { depth = 1, monster = null, rift = false, chest = false } = {}) {
  const named = [], general = [];
  for (const g of [WEAPONS, ARMORS]) for (const [id, x] of Object.entries(g)) {
    const r = x.recipe;
    if (!r || !r.price || s.recipes?.[id]) continue;
    const u = r.unlock ?? {};
    if (u.kills) { if (monster === u.kills) named.push(id); else if (chest && rift && depth >= recipeTier(r)) general.push(id); }
    else if (u.deepest) { if (depth >= u.deepest) general.push(id); }
    else if (u.riftClears) { if (rift && depth >= recipeTier(r)) general.push(id); }
    else general.push(id);
  }
  return { named, general };
}
// 古いセーブ（武器・防具の段階）を、種類の持ち物に読み替える
const OLD_WEAPONS = ['iron_sword', 'steel_sword', 'fine_sword', 'blacksteel_sword', 'mithril_sword', 'dragonbone_sword', 'spiritsilver_sword', 'stariron_sword'];
const OLD_ARMORS = ['rough_fur', 'leather', 'chain', 'scale', 'plate', 'mithril_chain', 'dragon_armor', 'star_armor'];
export function migrateGear(s) {
  if (s.weaponLevel !== undefined || !s.weapons?.length) { const lv = s.weaponLevel ?? 0; s.weapons = OLD_WEAPONS.slice(0, lv + 1); s.weapon = OLD_WEAPONS[lv] ?? 'iron_sword'; }
  if (s.armorLevel !== undefined || !s.armors?.length) { const lv = s.armorLevel ?? 0; s.armors = OLD_ARMORS.slice(0, lv + 1); s.armor = OLD_ARMORS[lv] ?? 'rough_fur'; }
  if (!WEAPONS[s.weapon]) s.weapon = 'iron_sword';
  if (!ARMORS[s.armor]) s.armor = 'rough_fur';
  s.recipes ??= {};
  delete s.weaponLevel; delete s.armorLevel;
  return s;
}
Object.assign(NEW_GAME, { weapons: ['iron_sword'], weapon: 'iron_sword', armors: ['rough_fur'], armor: 'rough_fur', recipes: {}, forged: 0 });
delete NEW_GAME.weaponLevel; delete NEW_GAME.armorLevel;
// 宝箱から設計図が見つかる確率
CHEST.blueprint = 0.15;        // 宝箱から設計図（次元の亀裂の宝箱は 2 倍）
// 装備の実績（段階の代わりに、集めた数・作った数）
for (const a of ACHIEVEMENTS) {
  if (a.id === 'weapon4') Object.assign(a, { name: '武器集め', desc: '武器を 5 種類集める', type: 'weapons', n: 5, reward: 300 });
  if (a.id === 'weapon8') Object.assign(a, { name: '武器庫の主', desc: '武器を 20 種類集める', type: 'weapons', n: 20, reward: 8000 });
  if (a.id === 'armor4') Object.assign(a, { name: '衣装持ち', desc: '防具を 5 種類集める', type: 'armors', n: 5, reward: 300 });
  if (a.id === 'armor8') Object.assign(a, { name: '鎧の蒐集家', desc: '防具を 12 種類集める', type: 'armors', n: 12, reward: 6000 });
}
ACHIEVEMENTS.push(
  { id: 'forge1', name: '初めての鍛冶', desc: '鍛冶場で装備を 1 つ作る', type: 'forged', n: 1, reward: 100 },
  { id: 'forge10', name: '鍛冶の常連', desc: '鍛冶場で装備を 10 個作る', type: 'forged', n: 10, reward: 2000 },
  { id: 'recipe10', name: '設計図集め', desc: '設計図を 10 枚集める', type: 'recipes', n: 10, reward: 1500 },
  { id: 'legend', name: '伝説の武具', desc: '天雷の戦槌か竜王の鎧を作る', type: 'legend', n: 1, reward: 30000 },
);
