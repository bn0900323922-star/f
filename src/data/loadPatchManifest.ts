import { CompanionOutfit, LoadEmotion } from '../types';

export interface PatchRect {
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

export interface OutfitPatchSpec {
  mouth: PatchRect;
  face: PatchRect;
  exprMouth: PatchRect;
  mouth1Src: string;
  mouth2Src: string;
}

export const VN_EMOTIONS: readonly LoadEmotion[] = [
  'neutral',
  'smile',
  'closed_smile',
  'shy',
  'blush',
  'smirk',
  'angry',
  'surprised',
  'sad',
] as const;

const LEGACY_EMOTION_MAP: Record<string, LoadEmotion> = {
  gentle_peek: 'smile',
  peek: 'shy',
  blink: 'neutral',
  sleepy: 'sad',
  happy: 'smile',
  jealous: 'angry',
  annoyed: 'angry',
  shocked: 'surprised',
};

export function normalizeVnEmotion(raw?: string): LoadEmotion {
  const key = String(raw || '').trim().toLowerCase();
  if ((VN_EMOTIONS as readonly string[]).includes(key)) {
    return key as LoadEmotion;
  }
  return LEGACY_EMOTION_MAP[key] || 'neutral';
}

export function getExpressionPatchPaths(
  outfit: CompanionOutfit,
  emotion: LoadEmotion
): { faceSrc?: string; exprMouthSrc?: string } {
  if (emotion === 'neutral') {
    return outfit === 'outing'
      ? { exprMouthSrc: '/assets/sprites/patches/expr_outing_neutral_mouth.png' }
      : {};
  }
  return {
    faceSrc: `/assets/sprites/patches/expr_${outfit}_${emotion}_face.png`,
    exprMouthSrc: `/assets/sprites/patches/expr_${outfit}_${emotion}_mouth.png`,
  };
}

export const LOAD_PATCH_MANIFEST: Record<CompanionOutfit, OutfitPatchSpec> = {
  casual: {
    mouth: { leftPct: 47.094, topPct: 19.648, widthPct: 7.009, heightPct: 2.046 },
    face: { leftPct: 37.521, topPct: 11.656, widthPct: 23.846, heightPct: 7.279 },
    exprMouth: { leftPct: 46.923, topPct: 19.743, widthPct: 7.35, heightPct: 1.142 },
    mouth1Src: '/assets/sprites/patches/casual_mouth_1.png',
    mouth2Src: '/assets/sprites/patches/casual_mouth_2.png',
  },
  uniform: {
    mouth: { leftPct: 47.104, topPct: 20.81, widthPct: 7.07, heightPct: 2.002 },
    face: { leftPct: 37.479, topPct: 12.989, widthPct: 23.935, heightPct: 7.123 },
    exprMouth: { leftPct: 46.934, topPct: 20.903, widthPct: 7.325, heightPct: 1.117 },
    mouth1Src: '/assets/sprites/patches/uniform_mouth_1.png',
    mouth2Src: '/assets/sprites/patches/uniform_mouth_2.png',
  },
  outing: {
    mouth: { leftPct: 46.441, topPct: 19.737, widthPct: 7.881, heightPct: 2.344 },
    face: { leftPct: 37.458, topPct: 12.143, widthPct: 23.729, heightPct: 7.173 },
    exprMouth: { leftPct: 46.695, topPct: 19.972, widthPct: 7.288, heightPct: 1.125 },
    mouth1Src: '/assets/sprites/patches/outing_mouth_1.png',
    mouth2Src: '/assets/sprites/patches/outing_mouth_2.png',
  },
};
