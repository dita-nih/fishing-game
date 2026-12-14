// Fish painter for Tideledger. A species record (proportions, tail shape,
// pattern, palette) is turned into a side-view fish on the canvas: layered
// body shading, fin work, species flourishes (the marlin's spear bill, the
// angler's lure light, catfish whiskers) and optional leap rotation plus a
// rarity aura for the hero fish on the line.
export function drawFish(ctx, species, x, y, size, opts = {}) {
  const {
    flip = false, wag = 0, alpha = 1, shiny = false,
    silhouette = false, angle = 0, glow = null,
  } = opts;
  const len = size * species.len;
  const girth = size * species.girth;
  const palette = silhouette ? ['#16333f', '#0f2a36', '#0a202b'] : species.colors;
  const [pale, mid, dark] = palette;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  // Body sway is a gentle oscillation around the leap angle, never a spin.
  ctx.rotate(angle + Math.sin(wag * 2.2) * 0.07);

  // Rarity aura: a soft halo that makes a hooked prize read at a glance.
  if (glow) {
    const halo = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 1.5);
    halo.addColorStop(0, glow);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha * 0.5;
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 1.5, size * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
  }

  const tailX = -len * 0.5;
  const sway = Math.sin(wag * 6) * girth * 0.2;

  // --- tail fin, one silhouette per family ---
  ctx.fillStyle = dark;
  ctx.beginPath();
  switch (species.tail) {
    case 'fork':
      ctx.moveTo(tailX, 0);
      ctx.lineTo(tailX - len * 0.3, -girth * 0.62 + sway);
      ctx.lineTo(tailX - len * 0.18, 0);
      ctx.lineTo(tailX - len * 0.3, girth * 0.62 + sway);
      break;
    case 'flow':
      ctx.moveTo(tailX, 0);
      ctx.bezierCurveTo(tailX - len * 0.34, -girth * 0.55 + sway, tailX - len * 0.4, girth * 0.15, tailX - len * 0.3, girth * 0.62 + sway);
      ctx.bezierCurveTo(tailX - len * 0.15, girth * 0.22, tailX - len * 0.1, -girth * 0.12, tailX, 0);
      break;
    case 'shark':
      ctx.moveTo(tailX, 0);
      ctx.lineTo(tailX - len * 0.27, -girth * 0.78 + sway);
      ctx.lineTo(tailX - len * 0.11, girth * 0.08);
      ctx.lineTo(tailX - len * 0.2, girth * 0.46 + sway);
      break;
    case 'point':
      ctx.moveTo(tailX, 0);
      ctx.lineTo(tailX - len * 0.34, sway);
      ctx.lineTo(tailX, girth * 0.18);
      break;
    case 'square':
      ctx.moveTo(tailX, -girth * 0.12);
      ctx.lineTo(tailX - len * 0.25, -girth * 0.48 + sway);
      ctx.lineTo(tailX - len * 0.25, girth * 0.48 + sway);
      ctx.lineTo(tailX, girth * 0.12);
      break;
    default:
      ctx.moveTo(tailX, 0);
      ctx.bezierCurveTo(tailX - len * 0.25, -girth * 0.55 + sway, tailX - len * 0.25, girth * 0.55 + sway, tailX, 0);
  }
  ctx.closePath();
  ctx.fill();

  // --- body path, reused for fill and pattern clipping ---
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.bezierCurveTo(-len * 0.28, -girth * 0.58, len * 0.16, -girth * 0.55, len * 0.5, -girth * 0.09);
    ctx.bezierCurveTo(len * 0.55, -girth * 0.02, len * 0.55, girth * 0.02, len * 0.5, girth * 0.09);
    ctx.bezierCurveTo(len * 0.16, girth * 0.55, -len * 0.28, girth * 0.58, -len * 0.5, 0);
    ctx.closePath();
  };

  const bodyGrad = ctx.createLinearGradient(0, -girth * 0.55, 0, girth * 0.55);
  bodyGrad.addColorStop(0, dark);
  bodyGrad.addColorStop(0.38, mid);
  bodyGrad.addColorStop(0.72, pale);
  bodyGrad.addColorStop(1, mid);
  ctx.fillStyle = bodyGrad;
  bodyPath();
  ctx.fill();

  if (!silhouette) {
    // Wet sheen along the back and a bright belly line.
    ctx.save();
    bodyPath();
    ctx.clip();
    const sheen = ctx.createLinearGradient(0, -girth * 0.55, 0, girth * 0.1);
    sheen.addColorStop(0, 'rgba(255,255,255,0.5)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-len * 0.5, -girth * 0.55, len, girth * 0.5);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(len * 0.05, girth * 0.34, len * 0.34, girth * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    // Scale speckle.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 7; i++) {
      const sx = -len * 0.34 + i * len * 0.11;
      ctx.beginPath();
      ctx.arc(sx, -girth * 0.12 + (i % 2) * girth * 0.16, girth * 0.07, 0.4, 2.4);
      ctx.fill();
    }
    ctx.restore();
  }

  // --- dorsal fin with a spined leading edge ---
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-len * 0.16, -girth * 0.44);
  ctx.quadraticCurveTo(len * 0.02, -girth * 0.86, len * 0.24, -girth * 0.42);
  ctx.quadraticCurveTo(len * 0.04, -girth * 0.3, -len * 0.16, -girth * 0.44);
  ctx.fill();
  if (!silhouette) {
    ctx.strokeStyle = dark;
    ctx.lineWidth = Math.max(1, size * 0.016);
    for (let i = 0; i < 4; i++) {
      const fx = -len * 0.08 + i * len * 0.08;
      ctx.beginPath();
      ctx.moveTo(fx, -girth * 0.44);
      ctx.lineTo(fx + len * 0.03, -girth * (0.62 + i * 0.05));
      ctx.stroke();
    }
  }

  // --- pattern, clipped inside the body ---
  if (!silhouette && species.pattern !== 'plain') {
    ctx.save();
    bodyPath();
    ctx.clip();
    ctx.globalAlpha = alpha * 0.6;
    ctx.fillStyle = dark;
    if (species.pattern === 'stripes') {
      for (let i = 0; i < 5; i++) {
        const sx = -len * 0.3 + i * len * 0.16;
        ctx.beginPath();
        ctx.ellipse(sx, 0, len * 0.032, girth * 0.56, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (species.pattern === 'bands') {
      for (let i = 0; i < 4; i++) ctx.fillRect(-len * 0.34 + i * len * 0.2, -girth / 2, len * 0.07, girth);
    } else if (species.pattern === 'spots') {
      const spots = [[-0.3, -0.12], [-0.12, 0.1], [0.04, -0.18], [0.16, 0.06], [-0.2, 0.2], [0.28, -0.05]];
      for (const [px, py] of spots) {
        ctx.beginPath();
        ctx.arc(px * len, py * girth, girth * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (species.pattern === 'patch') {
      ctx.fillStyle = mid;
      ctx.beginPath();
      ctx.ellipse(-len * 0.18, -girth * 0.1, len * 0.16, girth * 0.3, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.ellipse(len * 0.14, girth * 0.12, len * 0.12, girth * 0.24, -0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = alpha;
  }

  // --- pectoral fin ---
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(len * 0.12, girth * 0.08);
  ctx.quadraticCurveTo(len * 0.0, girth * 0.46, len * 0.21, girth * 0.37);
  ctx.quadraticCurveTo(len * 0.23, girth * 0.14, len * 0.12, girth * 0.08);
  ctx.fill();

  if (!silhouette) {
    // Gill plate line.
    ctx.strokeStyle = dark;
    ctx.lineWidth = Math.max(1, size * 0.02);
    ctx.globalAlpha = alpha * 0.7;
    ctx.beginPath();
    ctx.arc(len * 0.3, 0, girth * 0.35, -1.1, 1.1);
    ctx.stroke();
    ctx.globalAlpha = alpha;

    // Eye: dark bead, pale ring, catch-light.
    const eyeR = Math.max(1.6, size * 0.05);
    ctx.fillStyle = pale;
    ctx.beginPath();
    ctx.arc(len * 0.38, -girth * 0.13, eyeR * 1.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0d1c26';
    ctx.beginPath();
    ctx.arc(len * 0.38, -girth * 0.13, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(len * 0.4, -girth * 0.16, eyeR * 0.36, 0, Math.PI * 2);
    ctx.fill();

    // Mouth line.
    ctx.strokeStyle = '#0d1c26';
    ctx.lineWidth = Math.max(1, size * 0.018);
    ctx.beginPath();
    ctx.arc(len * 0.5, girth * 0.02, girth * 0.1, 0.4, 2.2);
    ctx.stroke();

    // Species flourishes.
    if (species.id === 'marlin') {
      // The spear bill that names the fish.
      ctx.strokeStyle = dark;
      ctx.lineWidth = Math.max(1.4, size * 0.03);
      ctx.beginPath();
      ctx.moveTo(len * 0.5, -girth * 0.04);
      ctx.lineTo(len * 0.86, -girth * 0.1);
      ctx.stroke();
      ctx.lineWidth = Math.max(1, size * 0.014);
      ctx.beginPath();
      ctx.moveTo(len * 0.5, girth * 0.05);
      ctx.lineTo(len * 0.72, girth * 0.02);
      ctx.stroke();
    }
    if (species.id === 'catfish') {
      ctx.strokeStyle = dark;
      ctx.lineWidth = Math.max(1, size * 0.02);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(len * 0.48, girth * 0.06 * s);
        ctx.quadraticCurveTo(len * 0.62, girth * 0.2 * s, len * 0.58, girth * 0.34 * s);
        ctx.stroke();
      }
    }
    if (species.id === 'angler') {
      ctx.strokeStyle = dark;
      ctx.lineWidth = Math.max(1, size * 0.025);
      ctx.beginPath();
      ctx.moveTo(len * 0.34, -girth * 0.3);
      ctx.quadraticCurveTo(len * 0.5, -girth * 0.62, len * 0.6, -girth * 0.5);
      ctx.stroke();
      const lureGlow = ctx.createRadialGradient(len * 0.6, -girth * 0.5, 0, len * 0.6, -girth * 0.5, size * 0.22);
      lureGlow.addColorStop(0, 'rgba(255,240,170,0.95)');
      lureGlow.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = lureGlow;
      ctx.beginPath();
      ctx.arc(len * 0.6, -girth * 0.5, size * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    if (species.id === 'leviathan') {
      // A low crest of plates down the spine.
      ctx.fillStyle = dark;
      for (let i = 0; i < 5; i++) {
        const cx = -len * 0.3 + i * len * 0.15;
        ctx.beginPath();
        ctx.moveTo(cx - len * 0.04, -girth * 0.42);
        ctx.lineTo(cx, -girth * 0.62);
        ctx.lineTo(cx + len * 0.04, -girth * 0.42);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (shiny) {
      ctx.fillStyle = 'rgba(255,255,210,0.9)';
      for (let i = 0; i < 6; i++) {
        const sx = Math.sin(i * 2.4 + wag) * len * 0.3;
        const sy = Math.cos(i * 1.7) * girth * 0.25;
        ctx.beginPath();
        ctx.arc(sx, sy, size * 0.032, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
