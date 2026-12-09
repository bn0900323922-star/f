import {
  CharacterCard,
  ChatMessage,
  CompanionOutfit,
  EngineConfig,
  MemoryItem,
  MomentsPost,
  UserLocationSnapshot,
  UserPersona,
  WeatherSnapshot,
  WishItem,
} from '../types';
import { toCustomApiPayload } from './apiClient';

interface PhotoPlanPayload {
  visualMode: 'load_scene' | 'still_life';
  sceneTitle: string;
  scenePromptEn: string;
  sceneDetailsZh: string;
  backdropKey: string;
  cameraAngle: string;
  timeMood: 'morning' | 'day' | 'dusk' | 'night' | 'rain';
  props: string[];
  stickyNoteText?: string;
}

const ALL_MOMENT_SCENES = [
  'cafe_window',
  'seaside_pier',
  'night_street',
  'rainy_window',
  'morning_desk',
  'park_bench',
  'convenience_store',
  'bookstore_corner',
  'rooftop_dusk',
] as const;

type MomentSceneKey = (typeof ALL_MOMENT_SCENES)[number];

interface ScenePalette {
  skyTop: string;
  skyMid: string;
  skyBot: string;
  accent: string;
  glow: string;
  dark: string;
}

function resolvePalette(timeMood: PhotoPlanPayload['timeMood'], seed: number): ScenePalette {
  const shift = seed % 3;
  if (timeMood === 'night') {
    return {
      skyTop: shift === 0 ? '#0b1224' : shift === 1 ? '#11162a' : '#080e1c',
      skyMid: '#1a233a',
      skyBot: '#29324d',
      accent: shift === 0 ? '#ffd89c' : '#b8d7ff',
      glow: 'rgba(255, 224, 160, 0.32)',
      dark: '#0a0e18',
    };
  }
  if (timeMood === 'dusk') {
    return {
      skyTop: shift === 0 ? '#384673' : '#4a3d6e',
      skyMid: shift === 0 ? '#b9697b' : '#c97864',
      skyBot: '#f3b78b',
      accent: '#ffe3b3',
      glow: 'rgba(255, 198, 138, 0.4)',
      dark: '#1c1828',
    };
  }
  if (timeMood === 'rain') {
    return {
      skyTop: '#3e4d5e',
      skyMid: '#64768a',
      skyBot: '#94a6b8',
      accent: '#d6ecff',
      glow: 'rgba(186, 224, 255, 0.28)',
      dark: '#1f2732',
    };
  }
  if (timeMood === 'morning') {
    return {
      skyTop: '#7bb5e8',
      skyMid: '#bddcf2',
      skyBot: '#f8ead4',
      accent: '#fff6de',
      glow: 'rgba(255, 246, 210, 0.45)',
      dark: '#312c2a',
    };
  }
  return {
    skyTop: shift === 0 ? '#5c9cd9' : '#6ea8dc',
    skyMid: '#9ac8eb',
    skyBot: '#dfeffa',
    accent: '#ffffff',
    glow: 'rgba(255, 255, 255, 0.35)',
    dark: '#262b34',
  };
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export async function renderRealtimeMomentPhotoCanvas(opts: {
  photoPlan: PhotoPlanPayload;
  outfit: CompanionOutfit;
  weather?: WeatherSnapshot;
  userName: string;
}): Promise<string> {
  const { photoPlan, weather } = opts;
  const W = 800;
  const H = 600;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const seed = Math.floor(Math.random() * 999983) + 17;
  const rand = seededRand(seed);
  const sceneKey: MomentSceneKey = ALL_MOMENT_SCENES.includes(
    photoPlan.backdropKey as MomentSceneKey
  )
    ? (photoPlan.backdropKey as MomentSceneKey)
    : 'night_street';
  const mood: PhotoPlanPayload['timeMood'] =
    weather?.isRainy && Math.random() < 0.5 ? 'rain' : photoPlan.timeMood || 'day';
  const pal = resolvePalette(mood, seed);

  // 1. Base Sky / Ambient Gradient
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(0.55, pal.skyMid);
  sky.addColorStop(1, pal.skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Soft clouds / atmospheric bokeh
  if (mood === 'night') {
    for (let i = 0; i < 42; i++) {
      const sx = rand() * W;
      const sy = rand() * H * 0.62;
      const r = 0.7 + rand() * 1.6;
      ctx.fillStyle = `rgba(255,255,255,${(0.25 + rand() * 0.55).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 8; i++) {
      const cx = rand() * W;
      const cy = 60 + rand() * (H * 0.35);
      const rx = 70 + rand() * 110;
      const ry = 20 + rand() * 30;
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, (rand() - 0.5) * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Scene-Specific Layered Illustration (Zero text stamps, zero characters, unique composition every time)
  if (sceneKey === 'cafe_window') {
    // Sunlit wooden cafe corner with window panes & drink/book variation
    const sillY = H * (0.66 + (rand() - 0.5) * 0.06);
    // Exterior greenery blur
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = mood === 'night' ? 'rgba(24,42,46,0.45)' : 'rgba(92,148,108,0.26)';
      ctx.beginPath();
      ctx.arc(rand() * W, 140 + rand() * 240, 34 + rand() * 54, 0, Math.PI * 2);
      ctx.fill();
    }
    // Diagonal sunbeam
    const beam = ctx.createLinearGradient(0, 0, W * 0.7, sillY);
    beam.addColorStop(0, pal.glow);
    beam.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(80 + rand() * 120, 0);
    ctx.lineTo(360 + rand() * 120, 0);
    ctx.lineTo(W * 0.88, sillY);
    ctx.lineTo(W * 0.32, sillY);
    ctx.closePath();
    ctx.fill();

    // Window frame mullion
    ctx.fillStyle = pal.dark;
    ctx.fillRect(W * (0.44 + (rand() - 0.5) * 0.14), 0, 14, sillY);
    ctx.fillRect(0, sillY * 0.48, W, 11);

    // Warm oak table
    const tableGrad = ctx.createLinearGradient(0, sillY, 0, H);
    tableGrad.addColorStop(0, '#7b553b');
    tableGrad.addColorStop(1, '#4c3222');
    ctx.fillStyle = tableGrad;
    ctx.fillRect(0, sillY, W, H - sillY);

    // Glass of iced drink + ceramic plate or notebook (randomized position)
    const cupX = 220 + rand() * 340;
    const cupY = sillY + 26 + rand() * 24;
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(cupX, cupY - 82, 54, 92);
    ctx.fillStyle = rand() < 0.5 ? '#5c3317' : '#6f8f54';
    ctx.fillRect(cupX + 4, cupY - 58, 46, 62);
    // Ice cubes
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(cupX + 10, cupY - 52, 16, 14);
    ctx.fillRect(cupX + 28, cupY - 46, 15, 14);
    // Straw
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cupX + 34, cupY - 22);
    ctx.lineTo(cupX + 48, cupY - 108);
    ctx.stroke();

    // Small closed notebook nearby
    const bookX = cupX > 400 ? cupX - 185 : cupX + 115;
    ctx.save();
    ctx.translate(bookX, cupY - 12);
    ctx.rotate((rand() - 0.5) * 0.18);
    ctx.fillStyle = '#e8dfd1';
    ctx.fillRect(0, 0, 128, 72);
    ctx.fillStyle = '#2d2d34';
    ctx.fillRect(0, 0, 12, 72);
    ctx.restore();
  } else if (sceneKey === 'seaside_pier') {
    const horizon = H * (0.54 + (rand() - 0.5) * 0.06);
    // Sun or Moon orb
    const orbX = W * (0.25 + rand() * 0.5);
    const orbY = horizon - 38 - rand() * 65;
    const orbGrad = ctx.createRadialGradient(orbX, orbY, 4, orbX, orbY, 68);
    orbGrad.addColorStop(0, '#fff7e6');
    orbGrad.addColorStop(0.35, pal.glow);
    orbGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(orbX, orbY, 68, 0, Math.PI * 2);
    ctx.fill();

    // Ocean surface
    const seaGrad = ctx.createLinearGradient(0, horizon, 0, H);
    seaGrad.addColorStop(0, pal.skyMid);
    seaGrad.addColorStop(1, pal.dark);
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, horizon, W, H - horizon);

    // Water shimmer lines
    for (let i = 0; i < 28; i++) {
      const wy = horizon + 12 + i * ((H - horizon) / 28);
      const ww = 18 + rand() * 76;
      const wx = orbX + (rand() - 0.5) * 180 - ww / 2;
      ctx.fillStyle = `rgba(255,244,218,${(0.42 - i * 0.011).toFixed(2)})`;
      ctx.fillRect(wx, wy, ww, 2.2);
    }

    // Pier wooden railings in foreground
    ctx.fillStyle = pal.dark;
    ctx.fillRect(0, H - 96, W, 96);
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(36 + i * 145, H - 180, 12, 95);
    }
    ctx.fillRect(0, H - 178, W, 9);
  } else if (sceneKey === 'night_street') {
    // Twilight / Midnight quiet street with glowing streetlights & powerlines
    const roadY = H * 0.62;
    ctx.fillStyle = '#151926';
    ctx.fillRect(0, roadY, W, H - roadY);

    // Distant buildings silhouette
    for (let x = 0; x < W; x += 68) {
      const bh = 110 + rand() * 190;
      ctx.fillStyle = x % 136 === 0 ? '#181e2d' : '#121724';
      ctx.fillRect(x, roadY - bh, 64, bh);
      // Warm apartment windows
      for (let wy = roadY - bh + 18; wy < roadY - 22; wy += 24) {
        for (let wx = x + 10; wx < x + 52; wx += 18) {
          if (rand() < 0.34) {
            ctx.fillStyle = rand() < 0.5 ? '#ffe1a1' : '#cde4ff';
            ctx.fillRect(wx, wy, 9, 12);
          }
        }
      }
    }
    // Power lines
    ctx.strokeStyle = 'rgba(15,18,28,0.72)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 72 + i * 26);
      ctx.quadraticCurveTo(W * 0.5, 118 + i * 28, W, 62 + i * 24);
      ctx.stroke();
    }
    // Street lamps with soft bokeh halo
    const lampCount = 3;
    for (let i = 0; i < lampCount; i++) {
      const lx = 140 + i * 260 + (rand() - 0.5) * 40;
      const ly = roadY - 140 - rand() * 35;
      ctx.fillStyle = '#0d1018';
      ctx.fillRect(lx - 3, ly, 6, roadY - ly + 15);
      const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 58);
      glow.addColorStop(0, 'rgba(255, 232, 178, 0.92)');
      glow.addColorStop(1, 'rgba(255, 200, 120, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 58, 0, Math.PI * 2);
      ctx.fill();
      // Wet asphalt reflection
      ctx.fillStyle = 'rgba(255, 224, 165, 0.16)';
      ctx.fillRect(lx - 10, roadY + 12, 20, H - roadY);
    }
  } else if (sceneKey === 'rainy_window') {
    // Blurred city lights seen behind rain-streaked glass
    for (let i = 0; i < 24; i++) {
      const bx = rand() * W;
      const by = 140 + rand() * 360;
      const br = 12 + rand() * 36;
      const colors = ['rgba(255,212,150,0.28)', 'rgba(162,212,255,0.26)', 'rgba(255,158,158,0.2)'];
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    // Dark window sash
    ctx.fillStyle = '#181c24';
    ctx.fillRect(W * 0.48, 0, 16, H);
    ctx.fillRect(0, H * 0.84, W, H * 0.16);
    // Crisp glass rain droplets & streaks
    for (let i = 0; i < 65; i++) {
      const dx = rand() * W;
      const dy = rand() * (H * 0.82);
      const r = 1.5 + rand() * 4.2;
      ctx.fillStyle = 'rgba(232,245,255,0.45)';
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
      if (rand() < 0.35) {
        ctx.strokeStyle = 'rgba(232,245,255,0.28)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx + (rand() - 0.5) * 4, dy + 22 + rand() * 48);
        ctx.stroke();
      }
    }
  } else if (sceneKey === 'morning_desk') {
    // Minimal desk with warm lamp glow, open notebook, ceramic mug & earphones
    ctx.fillStyle = mood === 'night' ? '#1c1f29' : '#d6cfc4';
    ctx.fillRect(0, 0, W, H);
    const deskY = H * 0.42;
    const deskGrad = ctx.createLinearGradient(0, deskY, 0, H);
    deskGrad.addColorStop(0, mood === 'night' ? '#362d26' : '#a88463');
    deskGrad.addColorStop(1, mood === 'night' ? '#201b17' : '#7a5b40');
    ctx.fillStyle = deskGrad;
    ctx.fillRect(0, deskY, W, H - deskY);

    // Lamp light pool
    const lx = 180 + rand() * 160;
    const pool = ctx.createRadialGradient(lx, deskY + 90, 20, lx, deskY + 90, 290);
    pool.addColorStop(0, pal.glow);
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, W, H);

    // Ceramic mug
    const mx = 480 + rand() * 140;
    const my = deskY + 115;
    ctx.fillStyle = '#f2eee7';
    ctx.fillRect(mx, my - 56, 62, 64);
    ctx.strokeStyle = '#f2eee7';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(mx + 62, my - 24, 15, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    // Open notebook
    ctx.save();
    ctx.translate(220 + rand() * 70, deskY + 75);
    ctx.rotate((rand() - 0.5) * 0.08);
    ctx.fillStyle = '#fbf8f2';
    ctx.fillRect(0, 0, 210, 145);
    ctx.fillStyle = '#d4cdc1';
    ctx.fillRect(103, 0, 4, 145);
    ctx.restore();
  } else if (sceneKey === 'park_bench') {
    // Lush park trees & sunlight filtering onto bench
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle =
        mood === 'dusk'
          ? 'rgba(138, 86, 52, 0.36)'
          : mood === 'night'
          ? 'rgba(20, 42, 34, 0.55)'
          : 'rgba(72, 134, 78, 0.32)';
      ctx.beginPath();
      ctx.arc(rand() * W, rand() * H * 0.65, 36 + rand() * 68, 0, Math.PI * 2);
      ctx.fill();
    }
    // Path & grass
    ctx.fillStyle = mood === 'night' ? '#20262b' : '#b7ad9c';
    ctx.fillRect(0, H * 0.64, W, H * 0.36);
    // Park bench slats
    const bx = 210 + rand() * 160;
    const by = H * 0.56;
    ctx.fillStyle = '#6c4932';
    ctx.fillRect(bx, by, 280, 16);
    ctx.fillRect(bx, by + 24, 280, 16);
    ctx.fillRect(bx - 6, by + 48, 292, 14);
    ctx.fillStyle = '#25262b';
    ctx.fillRect(bx + 18, by - 4, 10, 88);
    ctx.fillRect(bx + 252, by - 4, 10, 88);
  } else if (sceneKey === 'convenience_store') {
    // Glowing late-night convenience store storefront from across pavement
    ctx.fillStyle = '#141722';
    ctx.fillRect(0, 0, W, H);
    const sx = 120 + rand() * 90;
    const sy = 150;
    const sw = 480;
    const sh = 270;
    // Store warm bright interior
    const storeGlow = ctx.createRadialGradient(sx + sw / 2, sy + sh / 2, 40, sx + sw / 2, sy + sh / 2, 360);
    storeGlow.addColorStop(0, 'rgba(255, 248, 224, 0.55)');
    storeGlow.addColorStop(1, 'rgba(20, 23, 34, 0)');
    ctx.fillStyle = storeGlow;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#f5f2e8';
    ctx.fillRect(sx, sy + 45, sw, sh - 45);
    // Sign stripe (clean abstract tricolor band, zero text)
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(sx, sy, sw, 16);
    ctx.fillStyle = '#2c7a5f';
    ctx.fillRect(sx, sy + 16, sw, 16);
    ctx.fillStyle = '#d96b43';
    ctx.fillRect(sx, sy + 32, sw, 14);
    // Window mullions & shelves silhouette
    ctx.fillStyle = '#262933';
    for (let x = sx; x <= sx + sw; x += 120) {
      ctx.fillRect(x, sy + 46, 6, sh - 46);
    }
    ctx.fillStyle = 'rgba(40,46,60,0.22)';
    ctx.fillRect(sx + 20, sy + 135, sw - 40, 12);
    ctx.fillRect(sx + 20, sy + 185, sw - 40, 12);
    // Sidewalk reflection
    ctx.fillStyle = 'rgba(255, 246, 214, 0.14)';
    ctx.fillRect(sx, sy + sh, sw, H - (sy + sh));
  } else if (sceneKey === 'bookstore_corner') {
    // Quiet library / wooden bookshelf aisle with soft sunlight
    ctx.fillStyle = mood === 'night' ? '#1c1816' : '#3a2c24';
    ctx.fillRect(0, 0, W, H);
    const shelfColors = ['#8c3f36', '#3c5a73', '#4d6b4c', '#b38b59', '#5a4e69', '#d2c7b8'];
    for (let row = 0; row < 4; row++) {
      const sy = 55 + row * 128;
      ctx.fillStyle = '#5c4132';
      ctx.fillRect(40, sy + 94, W - 80, 12);
      let bx = 56;
      while (bx < W - 75) {
        const bw = 16 + Math.floor(rand() * 20);
        const bh = 64 + Math.floor(rand() * 28);
        ctx.fillStyle = shelfColors[Math.floor(rand() * shelfColors.length)];
        ctx.fillRect(bx, sy + 94 - bh, bw, bh);
        bx += bw + 3 + Math.floor(rand() * 3);
      }
    }
    const beam = ctx.createLinearGradient(0, 0, W, H);
    beam.addColorStop(0, pal.glow);
    beam.addColorStop(0.65, 'rgba(255,255,255,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, W, H);
  } else {
    // rooftop_dusk: Twilight / dusk sky behind school rooftop fence
    const fenceY = H * 0.58;
    // Far city skyline
    for (let x = 0; x < W; x += 48) {
      const h = 45 + rand() * 85;
      ctx.fillStyle = 'rgba(24, 24, 38, 0.72)';
      ctx.fillRect(x, H - h - 24, 44, h + 24);
    }
    // Concrete parapet
    ctx.fillStyle = '#1b1d26';
    ctx.fillRect(0, H - 72, W, 72);
    // Mesh fence rails
    ctx.strokeStyle = 'rgba(22, 24, 32, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, fenceY);
    ctx.lineTo(W, fenceY);
    ctx.stroke();
    ctx.lineWidth = 1;
    for (let x = -120; x < W + 120; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, fenceY);
      ctx.lineTo(x + 120, H - 72);
      ctx.moveTo(x + 120, fenceY);
      ctx.lineTo(x, H - 72);
      ctx.stroke();
    }
  }

  // 3. Rain overlay if rainy
  if (mood === 'rain') {
    ctx.save();
    ctx.strokeStyle = 'rgba(232, 242, 255, 0.28)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 42; i++) {
      const rx = rand() * W;
      const ry = rand() * H;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 10, ry + 32);
      ctx.stroke();
    }
    ctx.restore();
  }

  return canvas.toDataURL('image/jpeg', 0.9);
}

function normalizeBigrams(s: string): Set<string> {
  const clean = s.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '');
  const out = new Set<string>();
  for (let i = 0; i < clean.length - 1; i++) {
    out.add(clean.slice(i, i + 2));
  }
  return out;
}

function isCaptionTooSimilar(candidate: string, historyCaptions: string[]): boolean {
  const cClean = candidate.replace(/\s+/g, '');
  if (!cClean) return true;
  if (cClean.includes('刚切好苹果') || cClean.includes('窗外有点凉')) return true;
  const cGrams = normalizeBigrams(cClean);
  for (const old of historyCaptions) {
    const oClean = old.replace(/\s+/g, '');
    if (!oClean) continue;
    if (cClean === oClean) return true;
    const oGrams = normalizeBigrams(oClean);
    if (cGrams.size < 3 || oGrams.size < 3) continue;
    let shared = 0;
    cGrams.forEach((g) => {
      if (oGrams.has(g)) shared += 1;
    });
    const ratio = shared / Math.min(cGrams.size, oGrams.size);
    if (ratio >= 0.55) return true;
  }
  return false;
}

export async function generateRealtimeMomentPost(opts: {
  character: CharacterCard;
  userPersona: UserPersona;
  weather?: WeatherSnapshot;
  gpsLocation?: UserLocationSnapshot;
  outfit: CompanionOutfit;
  recentMessages: ChatMessage[];
  memories: MemoryItem[];
  wishes: WishItem[];
  recentMoments: MomentsPost[];
  engine: EngineConfig;
  mode?: 'auto' | 'text' | 'photo';
  topicFocus?: 'auto' | 'daily' | 'about_user';
  excludeCheckinKeys?: string[];
  usedMomentKeys?: string[];
}): Promise<MomentsPost & { photoKey?: string }> {
  const {
    character,
    userPersona,
    weather,
    outfit,
    recentMessages,
    memories,
    wishes,
    recentMoments,
    engine,
    mode = 'auto',
    topicFocus = 'auto',
    excludeCheckinKeys = [],
    usedMomentKeys = [],
  } = opts;

  const customConfig = toCustomApiPayload(engine);
  const recentChatSummary = recentMessages
    .filter((m) => m.characterId === character.id && m.sender !== 'system_event')
    .slice(-8)
    .map((m) => `${m.sender === 'user' ? userPersona.name : character.name}: ${m.text.slice(0, 80)}`)
    .join('\n');

  const avoidCaptions = recentMoments
    .slice(0, 15)
    .map((p) => p.text.trim())
    .filter(Boolean);

  const recentMomentsSummaries = recentMoments
    .slice(0, 8)
    .map((p) => `- ${p.text.slice(0, 56)}`)
    .join('\n');

  const avoidPhotoThemes = Array.from(
    new Set([...excludeCheckinKeys, ...usedMomentKeys])
  ).slice(-14);

  const planRes = await fetch('/api/moments/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      characterName: character.name,
      characterPersona: character.persona,
      userName: userPersona.name,
      userDesc: userPersona.description,
      weatherText: weather ? `${weather.conditionText} ${weather.tempC}°C` : undefined,
      outfit,
      recentChatSummary,
      recentMemories: memories
        .filter((m) => m.enabled && m.characterId === character.id)
        .slice(0, 5)
        .map((m) => `${m.title}: ${m.content.slice(0, 60)}`)
        .join('\n'),
      recentWishes: wishes
        .slice(0, 3)
        .map((w) => w.text)
        .join('；'),
      recentMomentsSummaries,
      avoidCaptions,
      avoidPhotoThemes,
      mode,
      topicFocus,
      customConfig,
    }),
  });

  const planData = await planRes.json();
  if (!planRes.ok) {
    throw new Error(planData?.error || '生成朋友圈内容失败');
  }

  const topicKind: 'daily' | 'about_user' =
    planData.topicKind === 'about_user' ? 'about_user' : 'daily';

  if (!planData.hasPhoto) {
    let textOnly = String(planData.text || '').trim();
    if (!textOnly || isCaptionTooSimilar(textOnly, avoidCaptions)) {
      textOnly =
        topicKind === 'about_user'
          ? `路过车站那排自动贩卖机的时候多看了两眼，下次见你给你捎两罐热饮。`
          : `刚刚把书架最上面一层清理出来，外面的光线比中午暗了一点。`;
    }
    return {
      id: `mom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      characterId: character.id,
      authorType: 'character',
      authorName: character.remark || character.nickname || character.name,
      authorAvatar: character.avatar,
      text: textOnly,
      topicKind,
      likedByUser: false,
      likedByChar: false,
      comments: [],
      createdAt: Date.now(),
    };
  }

  let imageUrl = planData.customImageUrl ? String(planData.customImageUrl) : '';
  const photoPlan: PhotoPlanPayload = planData.photoPlan;

  // Ensure scene never repeats the most recent photo scenes
  const recentSceneKeys = usedMomentKeys.slice(-ALL_MOMENT_SCENES.length + 1);
  if (photoPlan) {
    const isValid = ALL_MOMENT_SCENES.includes(photoPlan.backdropKey as MomentSceneKey);
    const recentlyUsed = recentSceneKeys.some((k) => k.includes(photoPlan.backdropKey));
    if (!isValid || recentlyUsed) {
      const fresh = ALL_MOMENT_SCENES.filter((s) => !recentSceneKeys.some((k) => k.includes(s)));
      const pool = fresh.length > 0 ? fresh : [...ALL_MOMENT_SCENES];
      photoPlan.backdropKey = pool[Math.floor(Math.random() * pool.length)];
    }
    photoPlan.visualMode = 'still_life';
    photoPlan.stickyNoteText = undefined;
  }

  const resolvedPhotoKey = photoPlan
    ? `moment_vn_${photoPlan.backdropKey}_${photoPlan.timeMood}_${Date.now()}`
    : `moment_rt_${Date.now()}`;

  if (!imageUrl && photoPlan) {
    imageUrl = await renderRealtimeMomentPhotoCanvas({
      photoPlan,
      outfit,
      weather,
      userName: userPersona.name,
    });
  }

  let finalText = String(planData.textDraft || '').trim();
  const base64Idx = imageUrl.indexOf(',');
  const imageBase64 = imageUrl.startsWith('data:image/') && base64Idx > 0 ? imageUrl.slice(base64Idx + 1) : '';
  const imageMimeType = imageUrl.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';

  try {
    const capRes = await fetch('/api/moments/caption', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        characterName: character.name,
        characterPersona: character.persona,
        userName: userPersona.name,
        topicKind,
        weatherText: weather ? `${weather.conditionText} ${weather.tempC}°C` : undefined,
        sceneDetailsZh: photoPlan?.sceneDetailsZh || photoPlan?.sceneTitle || '',
        avoidCaptions,
        imageBase64: imageBase64 || undefined,
        imageMimeType,
        customConfig,
      }),
    });
    const capData = await capRes.json();
    if (capRes.ok && capData?.text) {
      finalText = String(capData.text).trim();
    }
  } catch {
    // Keep textDraft if caption refinement fails
  }

  if (!finalText || isCaptionTooSimilar(finalText, avoidCaptions)) {
    const fallbackNote = photoPlan?.sceneDetailsZh || photoPlan?.sceneTitle || '此刻的光影';
    finalText =
      topicKind === 'about_user'
        ? `看「${fallbackNote}」的时候走了下神，顺手拍下来发给你看看。`
        : `刚好停在「${fallbackNote}」这一幕，光线挺舒服的，留一张。`;
  }

  return {
    id: `mom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    characterId: character.id,
    authorType: 'character',
    authorName: character.remark || character.nickname || character.name,
    authorAvatar: character.avatar,
    text: finalText,
    imageUrl: imageUrl || undefined,
    imageDescription: photoPlan?.sceneDetailsZh || photoPlan?.sceneTitle,
    topicKind,
    likedByUser: false,
    likedByChar: false,
    comments: [],
    createdAt: Date.now(),
    photoKey: resolvedPhotoKey,
  };
}

export async function generateMomentCommentReply(opts: {
  character: CharacterCard;
  userPersona: UserPersona;
  post: MomentsPost;
  engine: EngineConfig;
}): Promise<string> {
  const res = await fetch('/api/moments/comment-reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      characterName: opts.character.name,
      characterPersona: opts.character.persona,
      userName: opts.userPersona.name,
      postAuthorType: opts.post.authorType,
      postText: opts.post.text,
      postImageDescription: opts.post.imageDescription,
      comments: opts.post.comments.map((c) => ({ authorName: c.authorName, text: c.text })),
      customConfig: toCustomApiPayload(opts.engine),
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || '回复评论失败');
  }
  return String(data?.reply || '').trim() || '看见你的评论了。';
}
