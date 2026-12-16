/**
 * @file skins.js (render)
 * @description رسم الجلود - تطبيق الألوان، الأنماط، العيون، المسارات، تأثيرات الموت
 */

import { getEquippedSkinData } from '../ui/skins.js';

/** وقت اللعبة للرسوم المتحركة */
let gameTime = 0;

/**
 * تحديث وقت اللعبة
 * @param {number} dt 
 */
export function updateSkinTime(dt) {
  gameTime += dt;
}

/**
 * رسم جسم اللاعب مع الجلد
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x - مركز X بالبكسل
 * @param {number} y - مركز Y بالبكسل
 * @param {number} radius - نصف القطر بالبكسل
 * @param {number} angle - زاوية الاتجاه (للأنماط الاتجاهية)
 * @param {Object} skinData - بيانات الجلد من getEquippedSkinData()
 */
export function drawPlayerBody(ctx, x, y, radius, angle, skinData) {
  const body = skinData.body;
  const pattern = skinData.pattern;
  
  // لون الجسم الأساسي
  let baseColor = body.color || '#3B82F6';
  
  // تأثير قوس قزح
  if (body.rainbow) {
    const hue = (gameTime * 60) % 360;
    baseColor = `hsl(${hue}, 80%, 55%)`;
  }
  
  // توهج الجسم
  if (body.glow) {
    const glowColor = body.glowColor || baseColor;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 15;
  }
  
  // رسم الدائرة الأساسية
  ctx.fillStyle = baseColor;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  
  // رسم النمط فوق الجسم
  if (pattern && pattern.type !== 'none') {
    drawPattern(ctx, x, y, radius, angle, pattern, baseColor);
  }
  
  // إعادة تعيين الظل
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
}

/**
 * رسم الأنماط على الجسم
 */
function drawPattern(ctx, x, y, radius, angle, pattern, baseColor) {
  ctx.save();
  ctx.translate(x, y);
  
  // قص للنمط داخل الدائرة
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();
  
  const patternColor = pattern.color || '#ffffff44';
  
  switch (pattern.type) {
    case 'stripes':
      drawStripes(ctx, radius, angle, pattern);
      break;
    case 'dots':
      drawDots(ctx, radius, pattern);
      break;
    case 'hex':
      drawHex(ctx, radius, pattern);
      break;
    case 'pulse':
      drawPulse(ctx, radius, pattern);
      break;
  }
  
  ctx.restore();
}

/**
 * رسم خطوط مائلة
 */
function drawStripes(ctx, radius, angle, pattern) {
  const spacing = pattern.spacing || 6;
  const width = pattern.width || 2;
  const patternAngle = pattern.angle || Math.PI / 4;
  
  ctx.fillStyle = pattern.color || '#ffffff33';
  ctx.strokeStyle = pattern.color || '#ffffff33';
  ctx.lineWidth = width;
  
  const maxDist = radius * 2;
  const count = Math.ceil(maxDist / spacing) + 2;
  
  for (let i = -count; i <= count; i++) {
    const offset = i * spacing;
    ctx.beginPath();
    ctx.moveTo(-radius * 1.5, offset);
    ctx.lineTo(radius * 1.5, offset);
    ctx.stroke();
  }
}

/**
 * رسم نقاط
 */
function drawDots(ctx, radius, pattern) {
  const spacing = pattern.spacing || 8;
  const dotRadius = pattern.radius || 2;
  const color = pattern.color || '#ffffff44';
  
  ctx.fillStyle = color;
  
  const cols = Math.ceil(radius * 2 / spacing) + 1;
  const rows = Math.ceil(radius * 2 / spacing) + 1;
  
  for (let col = -cols; col <= cols; col++) {
    for (let row = -rows; row <= rows; row++) {
      const px = col * spacing;
      const py = row * spacing;
      const dist = Math.hypot(px, py);
      
      if (dist <= radius - dotRadius) {
        ctx.beginPath();
        ctx.arc(px, py, dotRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/**
 * رسم نمط سداسي
 */
function drawHex(ctx, radius, pattern) {
  const size = pattern.size || 6;
  const color = pattern.color || '#ffffff33';
  
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  
  const hexHeight = size * Math.sqrt(3);
  const cols = Math.ceil(radius * 2 / (size * 1.5)) + 1;
  const rows = Math.ceil(radius * 2 / (hexHeight * 0.75)) + 1;
  
  for (let col = -cols; col <= cols; col++) {
    for (let row = -rows; row <= rows; row++) {
      const cx = col * size * 1.5;
      const cy = row * hexHeight * 0.75 + (col % 2 === 0 ? 0 : hexHeight * 0.375);
      const dist = Math.hypot(cx, cy);
      
      if (dist <= radius + size) {
        drawHexagon(ctx, cx, cy, size);
      }
    }
  }
  
  function drawHexagon(ctx, x, y, size) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      ctx.lineTo(x + Math.cos(a) * size, y + Math.sin(a) * size);
    }
    ctx.closePath();
    ctx.stroke();
  }
}

/**
 * رسم تأثير نبض
 */
function drawPulse(ctx, radius, pattern) {
  const speed = pattern.speed || 3;
  const color = pattern.color || '#ffffff55';
  
  const pulseRadius = radius * (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(gameTime * speed)));
  
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, pulseRadius, 0, Math.PI * 2);
  ctx.stroke();
  
  // نبض ثاني
  const pulseRadius2 = radius * (0.5 + 0.5 * (0.5 + 0.5 * Math.sin(gameTime * speed + Math.PI)));
  ctx.globalAlpha = 0.3;
  ctx.beginPath();
  ctx.arc(0, 0, pulseRadius2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/**
 * رسم العيون
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x - مركز X
 * @param {number} y - مركز Y
 * @param {number} radius - نصف قطر الجسم
 * @param {number} angle - زاوية النظر
 * @param {Object} skinData
 */
export function drawPlayerEyes(ctx, x, y, radius, angle, skinData) {
  const eyes = skinData.eyes;
  const eyeData = eyes.data || eyes;
  const eyeSize = (eyeData.size || 0.25) * radius;
  const eyeOffset = radius * 0.35;
  const pupilOffset = radius * 0.15;
  
  // موضع العينين
  const leftEyeX = x - eyeOffset;
  const rightEyeX = x + eyeOffset;
  const eyeY = y - radius * 0.1;
  
  // اتجاه النظر
  const lookX = Math.cos(angle);
  const lookY = Math.sin(angle);
  
  ctx.save();
  
  switch (eyeData.type) {
    case 'default':
    case 'glow':
      drawDefaultEyes(ctx, leftEyeX, rightEyeX, eyeY, eyeSize, pupilOffset, lookX, lookY, eyeData);
      break;
    case 'angry':
      drawAngryEyes(ctx, leftEyeX, rightEyeX, eyeY, eyeSize, pupilOffset, lookX, lookY, eyeData);
      break;
    case 'happy':
      drawHappyEyes(ctx, leftEyeX, rightEyeX, eyeY, eyeSize, eyeData);
      break;
    case 'shades':
      drawShades(ctx, x, y, radius, angle, eyeData);
      break;
    case 'heart':
      drawHeartEyes(ctx, leftEyeX, rightEyeX, eyeY, eyeSize, eyeData);
      break;
    case 'star':
      drawStarEyes(ctx, leftEyeX, rightEyeX, eyeY, eyeSize, eyeData);
      break;
  }
  
  ctx.restore();
}

/**
 * عيون افتراضية
 */
function drawDefaultEyes(ctx, leftX, rightX, y, size, pupilOffset, lookX, lookY, data) {
  const color = data.color || '#fff';
  const glowColor = data.glowColor;
  const pulse = data.pulse;
  
  // بياض العين
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(leftX, y, size, 0, Math.PI * 2);
  ctx.arc(rightX, y, size, 0, Math.PI * 2);
  ctx.fill();
  
  // توهج
  if (glowColor) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = pulse ? 8 + 4 * Math.sin(gameTime * 4) : 8;
  }
  
  // بؤبؤ
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(leftX + lookX * pupilOffset, y + lookY * pupilOffset, size * 0.5, 0, Math.PI * 2);
  ctx.arc(rightX + lookX * pupilOffset, y + lookY * pupilOffset, size * 0.5, 0, Math.PI * 2);
  ctx.fill();
  
  // لمعة
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(leftX + lookX * pupilOffset * 0.3, y + lookY * pupilOffset * 0.3 - size * 0.2, size * 0.2, 0, Math.PI * 2);
  ctx.arc(rightX + lookX * pupilOffset * 0.3, y + lookY * pupilOffset * 0.3 - size * 0.2, size * 0.2, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.shadowBlur = 0;
}

/**
 * عيون غاضبة
 */
function drawAngryEyes(ctx, leftX, rightX, y, size, pupilOffset, lookX, lookY, data) {
  const color = data.color || '#fff';
  const browColor = data.browColor || '#000';
  
  // حاجب غاضب
  ctx.strokeStyle = browColor;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  
  // حاجب يسار
  ctx.beginPath();
  ctx.moveTo(leftX - size * 1.2, y - size * 1.3);
  ctx.lineTo(leftX + size * 0.5, y - size * 0.8);
  ctx.stroke();
  
  // حاجب يمين
  ctx.beginPath();
  ctx.moveTo(rightX + size * 1.2, y - size * 1.3);
  ctx.lineTo(rightX - size * 0.5, y - size * 0.8);
  ctx.stroke();
  
  // بياض العين
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(leftX, y, size, 0, Math.PI * 2);
  ctx.arc(rightX, y, size, 0, Math.PI * 2);
  ctx.fill();
  
  // بؤبؤ
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(leftX + lookX * pupilOffset, y + lookY * pupilOffset, size * 0.5, 0, Math.PI * 2);
  ctx.arc(rightX + lookX * pupilOffset, y + lookY * pupilOffset, size * 0.5, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * عيون سعيدة (مغلقة)
 */
function drawHappyEyes(ctx, leftX, rightX, y, size, data) {
  const color = data.color || '#fff';
  
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  
  // عين يسار (قوس علوي)
  ctx.beginPath();
  ctx.arc(leftX, y, size, Math.PI, 0, true);
  ctx.stroke();
  
  // عين يمين
  ctx.beginPath();
  ctx.arc(rightX, y, size, Math.PI, 0, true);
  ctx.stroke();
  
  // خدود وردية
  ctx.fillStyle = '#ffcccc88';
  ctx.beginPath();
  ctx.arc(leftX - size * 0.5, y + size * 0.8, size * 0.6, 0, Math.PI * 2);
  ctx.arc(rightX + size * 0.5, y + size * 0.8, size * 0.6, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * نظارة شمس
 */
function drawShades(ctx, x, y, radius, angle, data) {
  const frameColor = data.frameColor || '#111';
  const lensColor = data.lensColor || '#0008';
  const size = (data.size || 0.35) * radius;
  const eyeOffset = radius * 0.35;
  const eyeY = y - radius * 0.1;
  
  const leftX = x - eyeOffset;
  const rightX = x + eyeOffset;
  const bridgeWidth = eyeOffset * 0.3;
  
  // إطار النظارة
  ctx.strokeStyle = frameColor;
  ctx.lineWidth = Math.max(2, radius * 0.08);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  
  // عدسة يسار
  ctx.beginPath();
  ctx.arc(leftX, eyeY, size, 0, Math.PI * 2);
  ctx.stroke();
  
  // عدسة يمين
  ctx.beginPath();
  ctx.arc(rightX, eyeY, size, 0, Math.PI * 2);
  ctx.stroke();
  
  // جسر الأنف
  ctx.beginPath();
  ctx.moveTo(leftX + size, eyeY);
  ctx.lineTo(rightX - size, eyeY);
  ctx.stroke();
  
  // عدسات ملونة
  ctx.fillStyle = lensColor;
  ctx.beginPath();
  ctx.arc(leftX, eyeY, size - ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.arc(rightX, eyeY, size - ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.fill();
  
  // انعكاس على العدسات
  ctx.fillStyle = '#fff4';
  ctx.beginPath();
  ctx.arc(leftX - size * 0.3, eyeY - size * 0.3, size * 0.3, 0, Math.PI * 2);
  ctx.arc(rightX - size * 0.3, eyeY - size * 0.3, size * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * عيون قلب
 */
function drawHeartEyes(ctx, leftX, rightX, y, size, data) {
  const color = data.color || '#EC4899';
  
  function drawHeart(cx, cy, s) {
    ctx.fillStyle = color;
    ctx.beginPath();
    const top = cy - s * 0.3;
    ctx.moveTo(cx, top + s * 0.5);
    ctx.bezierCurveTo(cx, top, cx - s, top, cx - s, top + s * 0.4);
    ctx.bezierCurveTo(cx - s, top + s * 0.8, cx, top + s * 1.2, cx, top + s * 1.5);
    ctx.bezierCurveTo(cx, top + s * 1.2, cx + s, top + s * 0.8, cx + s, top + s * 0.4);
    ctx.bezierCurveTo(cx + s, top, cx, top, cx, top + s * 0.5);
    ctx.fill();
  }
  
  drawHeart(leftX, y, size * 1.2);
  drawHeart(rightX, y, size * 1.2);
}

/**
 * عيون نجمة
 */
function drawStarEyes(ctx, leftX, rightX, y, size, data) {
  const color = data.color || '#F59E0B';
  
  function drawStar(cx, cy, s) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? s : s * 0.4;
      ctx.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
  
  drawStar(leftX, y, size * 1.1);
  drawStar(rightX, y, size * 1.1);
}

/**
 * رسم المسار مع الجلد
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array} trailPoints - نقاط المسار [{x, y}]
 * @param {string} color - لون اللاعب الأساسي
 * @param {Object} skinData
 */
export function drawTrail(ctx, trailPoints, color, skinData) {
  if (trailPoints.length < 2) return;
  
  const trail = skinData.trail;
  const trailData = trail.data || trail;
  
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  
  switch (trailData.type) {
    case 'line':
      drawLineTrail(ctx, trailPoints, color, trailData);
      break;
    case 'glow':
      drawGlowTrail(ctx, trailPoints, color, trailData);
      break;
    case 'particles':
      drawParticleTrail(ctx, trailPoints, color, trailData);
      break;
    case 'rainbow':
      drawRainbowTrail(ctx, trailPoints, trailData);
      break;
    case 'dashed':
      drawDashedTrail(ctx, trailPoints, color, trailData);
      break;
    default:
      drawLineTrail(ctx, trailPoints, color, { width: 3, style: 'solid' });
  }
}

/**
 * مسار خطي عادي
 */
function drawLineTrail(ctx, points, color, data) {
  ctx.strokeStyle = color;
  ctx.lineWidth = data.width || 3;
  
  if (data.style === 'dashed' || data.dash) {
    ctx.setLineDash(data.dash || [8, 4]);
  }
  
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
  
  ctx.setLineDash([]);
}

/**
 * مسار متوهج
 */
function drawGlowTrail(ctx, points, color, data) {
  const width = data.width || 4;
  const blur = data.blur || 8;
  
  // طبقة التوهج
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
  
  // طبقة المركز أفتح
  ctx.shadowBlur = 0;
  ctx.strokeStyle = lightenColor(color, 0.4);
  ctx.lineWidth = width * 0.4;
  
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
}

/**
 * مسار جسيمات
 */
function drawParticleTrail(ctx, points, color, data) {
  const count = data.count || 3;
  const size = data.size || 2;
  const life = data.life || 0.5;
  
  // رسم جسيمات على طول المسار
  for (let i = 0; i < points.length; i += 3) {
    const p = points[i];
    const progress = i / points.length;
    const alpha = progress * (1 - gameTime * 2 % 1) * 0.8; // تلاشي متحرك
    
    for (let j = 0; j < count; j++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * size * 3;
      const px = p.x + Math.cos(angle) * dist;
      const py = p.y + Math.sin(angle) * dist;
      const psize = size * (0.5 + Math.random() * 0.5);
      
      ctx.fillStyle = hexToRgba(color, alpha * (0.5 + Math.random() * 0.5));
      ctx.beginPath();
      ctx.arc(px, py, psize, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * مسار قزحي
 */
function drawRainbowTrail(ctx, points, data) {
  const width = data.width || 4;
  
  // رسم مقاطع ملونة
  for (let i = 0; i < points.length - 1; i++) {
    const progress = i / points.length;
    const hue = (gameTime * 120 + progress * 360) % 360;
    const segmentColor = `hsl(${hue}, 80%, 55%)`;
    
    ctx.strokeStyle = segmentColor;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    
    ctx.beginPath();
    ctx.moveTo(points[i].x, points[i].y);
    ctx.lineTo(points[i + 1].x, points[i + 1].y);
    ctx.stroke();
  }
}

/**
 * مسار متقطع
 */
function drawDashedTrail(ctx, points, color, data) {
  ctx.strokeStyle = color;
  ctx.lineWidth = data.width || 3;
  ctx.setLineDash(data.dash || [8, 4]);
  ctx.lineCap = 'round';
  
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
  
  ctx.setLineDash([]);
}

/**
 * رسم تأثير الموت
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} radius
 * @param {string} color
 * @param {Object} skinData
 * @param {number} progress - 0 إلى 1
 * @returns {boolean} هل انتهى التأثير
 */
export function drawDeathEffect(ctx, x, y, radius, color, skinData, progress) {
  const death = skinData.death;
  const deathData = death.data || death;
  
  switch (deathData.type) {
    case 'fade':
      return drawFadeDeath(ctx, x, y, radius, color, deathData, progress);
    case 'explode':
      return drawExplodeDeath(ctx, x, y, radius, color, deathData, progress);
    case 'shatter':
      return drawShatterDeath(ctx, x, y, radius, color, deathData, progress);
    case 'ghost':
      return drawGhostDeath(ctx, x, y, radius, color, deathData, progress);
    default:
      return drawFadeDeath(ctx, x, y, radius, color, { duration: 0.5 }, progress);
  }
}

/**
 * موت تلاشي
 */
function drawFadeDeath(ctx, x, y, radius, color, data, progress) {
  const alpha = 1 - progress;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  return progress >= 1;
}

/**
 * موت انفجار
 */
function drawExplodeDeath(ctx, x, y, radius, color, data, progress) {
  const particles = data.particles || 12;
  const duration = data.duration || 0.8;
  
  // جسيمات تتناثر
  for (let i = 0; i < particles; i++) {
    const angle = (i / particles) * Math.PI * 2 + gameTime * 5;
    const distance = radius * 3 * progress;
    const px = x + Math.cos(angle) * distance;
    const py = y + Math.sin(angle) * distance;
    const pSize = radius * 0.3 * (1 - progress);
    const alpha = 1 - progress;
    
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, pSize, 0, Math.PI * 2);
    ctx.fill();
  }
  
  // حلقة متوسعة
  ctx.globalAlpha = (1 - progress) * 0.5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, radius * (1 + progress * 3), 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  
  return progress >= 1;
}

/**
 * موت تحطم
 */
function drawShatterDeath(ctx, x, y, radius, color, data, progress) {
  const shards = data.shards || 8;
  const duration = data.duration || 1.0;
  
  // قطع زجاجية تتساقط
  for (let i = 0; i < shards; i++) {
    const angle = (i / shards) * Math.PI * 2;
    const fallDist = radius * 4 * progress * progress; // تسارع
    const rotate = progress * 4 * (i % 2 === 0 ? 1 : -1);
    const px = x + Math.cos(angle) * radius * 0.5;
    const py = y + Math.sin(angle) * radius * 0.5 - fallDist;
    
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rotate);
    
    ctx.fillStyle = color;
    ctx.globalAlpha = 1 - progress;
    
    // شكل شظية (مثلث)
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.4);
    ctx.lineTo(-radius * 0.2, radius * 0.3);
    ctx.lineTo(radius * 0.2, radius * 0.3);
    ctx.closePath();
    ctx.fill();
    
    ctx.restore();
  }
  
  return progress >= 1;
}

/**
 * موت شبح
 */
function drawGhostDeath(ctx, x, y, radius, color, data, progress) {
  const duration = data.duration || 1.2;
  
  // جسم يتلاشى
  ctx.globalAlpha = 1 - progress;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  
  // شبح يرتفع
  const ghostY = y - radius * 2 * progress;
  const ghostAlpha = Math.min(1, progress * 2) * (1 - progress);
  
  ctx.globalAlpha = ghostAlpha;
  ctx.fillStyle = '#fff8';
  
  // شكل شبح بسيط
  ctx.beginPath();
  ctx.arc(x, ghostY - radius * 0.5, radius * 0.8, 0, Math.PI * 2);
  ctx.fill();
  
  // ذيل الشبح
  ctx.beginPath();
  ctx.moveTo(x - radius * 0.6, ghostY + radius * 0.3);
  ctx.bezierCurveTo(
    x - radius, ghostY + radius,
    x + radius, ghostY + radius,
    x + radius * 0.6, ghostY + radius * 0.3
  );
  ctx.fill();
  
  // عيون الشبح
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(x - radius * 0.25, ghostY - radius * 0.3, radius * 0.12, 0, Math.PI * 2);
  ctx.arc(x + radius * 0.25, ghostY - radius * 0.3, radius * 0.12, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.globalAlpha = 1;
  
  return progress >= 1;
}

/**
 * تفتيح لون
 */
function lightenColor(color, amount) {
  // بسيط: تحويل لـ HSL وتفتيح
  if (color.startsWith('#')) {
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    const nr = Math.min(255, Math.floor(r + (255 - r) * amount));
    const ng = Math.min(255, Math.floor(g + (255 - g) * amount));
    const nb = Math.min(255, Math.floor(b + (255 - b) * amount));
    return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
  }
  return color;
}

/**
 * تحويل Hex إلى RGBA
 */
function hexToRgba(hex, alpha) {
  if (hex.startsWith('#')) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return hex;
}

/**
 * رسم عملات مكتسبة (تأثير بصري)
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} amount
 * @param {number} progress
 */
export function drawCoinGain(ctx, x, y, amount, progress) {
  const alpha = 1 - progress;
  const offsetY = -30 * progress;
  
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#F59E0B';
  ctx.font = 'bold 18px Cairo';
  ctx.textAlign = 'center';
  ctx.fillText(`+${amount} 💰`, x, y + offsetY);
  ctx.globalAlpha = 1;
}