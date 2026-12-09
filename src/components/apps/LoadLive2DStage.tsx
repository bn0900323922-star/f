import React, { useEffect, useRef, useState } from 'react';
import { CompanionDecor, CompanionOutfit, LoadAction, LoadEmotion } from '../../types';
import {
  LOAD_PATCH_MANIFEST,
  VN_EMOTIONS,
  getExpressionPatchPaths,
  normalizeVnEmotion,
} from '../../data/loadPatchManifest';
import bgPainterlyParkRoad from '../../assets/images/painterly_park_road_v2_1796841156122.jpg';
import bgPainterlyBedroom from '../../assets/images/painterly_bedroom_1796838319831.jpg';
import bgPainterlySunsetStreet from '../../assets/images/painterly_sunset_street_1796838319920.jpg';
import bgPainterlyCafeWindow from '../../assets/images/painterly_cafe_window_v2_1796841158109.jpg';
import bgPainterlyNightStudy from '../../assets/images/painterly_night_study_1796838321131.jpg';

export type TouchInteractionZone = 'pet_head' | 'poke_cheek' | 'caught_peek' | 'touch_outfit';

interface OutfitCalibration {
  id: CompanionOutfit;
  label: string;
  src: string;
  aspectRatio: number;
}

export const OUTFIT_CONFIG: Record<CompanionOutfit, OutfitCalibration> = {
  casual: {
    id: 'casual',
    label: '宽松服',
    src: '/assets/sprites/load_casual.png',
    aspectRatio: 1170 / 2102,
  },
  uniform: {
    id: 'uniform',
    label: '校服',
    src: '/assets/sprites/load_uniform.png',
    aspectRatio: 1174 / 2148,
  },
  outing: {
    id: 'outing',
    label: '出门服',
    src: '/assets/sprites/load_outing.png',
    aspectRatio: 1180 / 2133,
  },
};

export const DECOR_OPTIONS: Array<{ id: CompanionDecor; label: string }> = [
  { id: 'pure_black', label: '黑白渐变' },
  { id: 'wc_park_road', label: '林荫路' },
  { id: 'wc_bedroom', label: '卧室' },
  { id: 'wc_sunset_street', label: '日落街巷' },
  { id: 'wc_cafe_window', label: '咖啡窗边' },
  { id: 'wc_night_study', label: '夜色书房' },
];

export function normalizeCompanionDecor(decor?: CompanionDecor | string): CompanionDecor {
  switch (decor) {
    case 'pure_black':
    case 'minimal':
      return 'pure_black';
    case 'wc_park_road':
    case 'wc_bedroom':
    case 'wc_sunset_street':
    case 'wc_cafe_window':
    case 'wc_night_study':
      return decor;
    default:
      return 'pure_black';
  }
}

const DECOR_IMAGE_MAP: Partial<Record<CompanionDecor, string>> = {
  wc_park_road: bgPainterlyParkRoad,
  wc_bedroom: bgPainterlyBedroom,
  wc_sunset_street: bgPainterlySunsetStreet,
  wc_cafe_window: bgPainterlyCafeWindow,
  wc_night_study: bgPainterlyNightStudy,
};

interface LoadLive2DStageProps {
  outfit: CompanionOutfit;
  decor: CompanionDecor;
  emotion: LoadEmotion;
  action: LoadAction;
  actionSeq: number;
  isTypingByUser: boolean;
  isCharacterSpeaking: boolean;
  characterName: string;
  cameraMonitorEnabled?: boolean;
  onCameraSnapshot?: (base64Jpeg: string) => void;
  onInteract: (zone: TouchInteractionZone) => void;
}

const DecoratedBackdrop: React.FC<{ decor: CompanionDecor }> = ({ decor }) => {
  const normalized = normalizeCompanionDecor(decor);
  if (normalized === 'pure_black') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          background:
            'linear-gradient(180deg, #ffffff 0%, #f4f4f4 10%, #d2d2d2 30%, #969696 54%, #525252 78%, #1c1c1c 94%, #0d0d0d 100%)',
        }}
      />
    );
  }

  const imgSrc = DECOR_IMAGE_MAP[normalized] || bgPainterlyBedroom;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-stone-100">
      <img
        src={imgSrc}
        alt=""
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-center transition-opacity duration-300"
      />
    </div>
  );
};

export const LoadLive2DStage: React.FC<LoadLive2DStageProps> = ({
  outfit,
  decor,
  emotion,
  action,
  actionSeq,
  isCharacterSpeaking,
  characterName,
  onInteract,
}) => {
  const cal = OUTFIT_CONFIG[outfit];
  const patchSpec = LOAD_PATCH_MANIFEST[outfit];

  const headAnchorRef = useRef<HTMLDivElement>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number }>({ time: 0, x: 0, y: 0 });
  const overrideTimerRef = useRef<number | null>(null);

  const [localEmotionOverride, setLocalEmotionOverride] = useState<LoadEmotion | null>(null);
  const [showPatWarmth, setShowPatWarmth] = useState(false);
  const [mouthFrame, setMouthFrame] = useState<0 | 1 | 2>(0);

  const activeEmotion: LoadEmotion = normalizeVnEmotion(localEmotionOverride || emotion);

  // Preload all 9 VN expression face & mouth patches for active outfit so switching never flickers
  useEffect(() => {
    const urls = new Set<string>([cal.src, patchSpec.mouth1Src, patchSpec.mouth2Src]);
    for (const emo of VN_EMOTIONS) {
      const p = getExpressionPatchPaths(outfit, emo);
      if (p.faceSrc) urls.add(p.faceSrc);
      if (p.exprMouthSrc) urls.add(p.exprMouthSrc);
    }
    urls.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, [outfit, cal.src, patchSpec.mouth1Src, patchSpec.mouth2Src]);

  // Clear local tap override immediately whenever backend AI emotion updates
  useEffect(() => {
    if (overrideTimerRef.current) {
      window.clearTimeout(overrideTimerRef.current);
      overrideTimerRef.current = null;
    }
    setLocalEmotionOverride(null);
  }, [emotion, actionSeq]);

  // Animate speaking mouth patches cleanly while Load is speaking
  useEffect(() => {
    if (!isCharacterSpeaking) {
      setMouthFrame(0);
      return;
    }
    const sequence: Array<1 | 2 | 0> = [1, 2, 1, 2, 0, 1, 2];
    let step = 0;
    setMouthFrame(1);
    const id = window.setInterval(() => {
      step = (step + 1) % sequence.length;
      setMouthFrame(sequence[step]);
    }, 135);
    return () => window.clearInterval(id);
  }, [isCharacterSpeaking]);

  useEffect(() => {
    if (action === 'pat_head') {
      setShowPatWarmth(true);
      const t = window.setTimeout(() => setShowPatWarmth(false), 2200);
      return () => window.clearTimeout(t);
    }
  }, [action, actionSeq]);

  useEffect(() => {
    return () => {
      if (overrideTimerRef.current) {
        window.clearTimeout(overrideTimerRef.current);
      }
    };
  }, []);

  const classifyTouchZone = (clientY: number): TouchInteractionZone => {
    const rect = headAnchorRef.current?.getBoundingClientRect();
    if (!rect) return 'touch_outfit';
    const relY = (clientY - rect.top) / rect.height;
    if (relY < 0.16) return 'pet_head';
    if (relY < 0.265) {
      return activeEmotion === 'shy' || activeEmotion === 'smile' ? 'caught_peek' : 'poke_cheek';
    }
    return 'touch_outfit';
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = headAnchorRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const hitHead = relX >= 0.3 && relX <= 0.7 && relY >= 0.02 && relY <= 0.28;
    const hitTorso = relX >= 0.22 && relX <= 0.78 && relY > 0.28 && relY <= 0.74;
    if (!hitHead && !hitTorso) {
      return;
    }

    const nowMs = Date.now();
    const prevTap = lastTapRef.current;
    const isDoubleTap =
      nowMs - prevTap.time <= 380 && Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) <= 44;
    if (!isDoubleTap) {
      lastTapRef.current = { time: nowMs, x: e.clientX, y: e.clientY };
      return;
    }
    lastTapRef.current = { time: 0, x: 0, y: 0 };

    const zone = classifyTouchZone(e.clientY);
    if (zone === 'pet_head') {
      setLocalEmotionOverride('blush');
      setShowPatWarmth(true);
      window.setTimeout(() => setShowPatWarmth(false), 1800);
    } else if (zone === 'caught_peek') {
      setLocalEmotionOverride('shy');
    } else if (zone === 'poke_cheek') {
      setLocalEmotionOverride('blush');
    } else {
      setLocalEmotionOverride('smirk');
    }

    if (overrideTimerRef.current) window.clearTimeout(overrideTimerRef.current);
    overrideTimerRef.current = window.setTimeout(() => {
      setLocalEmotionOverride(null);
      overrideTimerRef.current = null;
    }, 2200);

    onInteract(zone);
  };

  const isTalkingMouthActive = isCharacterSpeaking && mouthFrame > 0;

  return (
    <div
      onPointerDown={handlePointerDown}
      className="relative w-full h-full flex items-start justify-center overflow-hidden touch-none cursor-pointer"
    >
      <DecoratedBackdrop decor={decor} />

      {showPatWarmth && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[6%] left-[24%] right-[24%] z-20 flex justify-center"
        >
          <div
            className="w-28 h-12 rounded-full blur-xl opacity-85 animate-pulse"
            style={{
              background:
                'radial-gradient(circle, rgba(245,194,142,0.55) 0%, rgba(244,174,146,0.24) 60%, transparent 100%)',
            }}
          />
        </div>
      )}

      {/* Pixel-Locked 2D Visual Novel Half-Body Sprite & Expression Crossfade Stage */}
      <div className="relative h-[160%] pt-[3%] flex items-start justify-center pointer-events-none">
        <div
          style={{
            aspectRatio: String(cal.aspectRatio),
            transform: 'translate3d(0px, 0px, 0)',
          }}
          className="relative h-full max-w-none origin-top pointer-events-auto"
        >
          <div ref={headAnchorRef} className="relative w-full h-full">
            <img
              src={cal.src}
              alt={characterName}
              draggable={false}
              referrerPolicy="no-referrer"
              style={{
                filter: 'drop-shadow(0 6px 14px rgba(0, 0, 0, 0.14))',
              }}
              className="relative z-10 w-full h-full object-contain select-none"
            />

            {/* 9-State VN Expression Face Patches — pre-mounted for zero-flicker smooth crossfade */}
            {VN_EMOTIONS.map((emo) => {
              const paths = getExpressionPatchPaths(outfit, emo);
              const isFaceActive = activeEmotion === emo;
              const isExprMouthActive = activeEmotion === emo && !isTalkingMouthActive;
              return (
                <React.Fragment key={emo}>
                  {paths.faceSrc && (
                    <img
                      src={paths.faceSrc}
                      alt=""
                      draggable={false}
                      style={{
                        left: `${patchSpec.face.leftPct}%`,
                        top: `${patchSpec.face.topPct}%`,
                        width: `${patchSpec.face.widthPct}%`,
                        height: `${patchSpec.face.heightPct}%`,
                        opacity: isFaceActive ? 1 : 0,
                        transition: 'opacity 260ms ease',
                      }}
                      className="pointer-events-none absolute z-20 object-fill select-none"
                    />
                  )}
                  {paths.exprMouthSrc && (
                    <img
                      src={paths.exprMouthSrc}
                      alt=""
                      draggable={false}
                      style={{
                        left: `${patchSpec.exprMouth.leftPct}%`,
                        top: `${patchSpec.exprMouth.topPct}%`,
                        width: `${patchSpec.exprMouth.widthPct}%`,
                        height: `${patchSpec.exprMouth.heightPct}%`,
                        opacity: isExprMouthActive ? 1 : 0,
                        transition: 'opacity 220ms ease',
                      }}
                      className="pointer-events-none absolute z-20 object-fill select-none"
                    />
                  )}
                </React.Fragment>
              );
            })}

            {/* Speaking mouth overlay synced with character voice / dialogue */}
            <img
              src={mouthFrame === 2 ? patchSpec.mouth2Src : patchSpec.mouth1Src}
              alt=""
              draggable={false}
              style={{
                left: `${patchSpec.mouth.leftPct}%`,
                top: `${patchSpec.mouth.topPct}%`,
                width: `${patchSpec.mouth.widthPct}%`,
                height: `${patchSpec.mouth.heightPct}%`,
                opacity: isTalkingMouthActive ? 1 : 0,
                transition: 'opacity 75ms ease',
              }}
              className="pointer-events-none absolute z-20 object-fill select-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
