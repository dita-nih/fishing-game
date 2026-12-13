// Canvas painter for Tideledger fish. Each species' data recipe (proportions,
// tail, pattern, palette) becomes a distinct side-view fish; `flip` mirrors
// the heading and `wag` (radians of tail sway) animates the swim.
export function drawFish(ctx, species, x, y, size, opts = {}) {
  const { flip = false, wag = 0, alpha = 1, shiny = false, silhouette = false } = opts;
  const L = size * species.len;
  const H = size * species.girth;
  const [light, mid, dark] = silhouette ? ['#12303c', '#0d2833', '#081d26'] : species.colors;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.rotate(wag * 0.25);

  // Tail.
  ctx.fillStyle = dark;
  ctx.beginPath();
  const tx = -L * 0.5;
  const sway = Math.sin(wag * 6) * H * 0.18;
  if (species.tail === 'fork') {
    ctx.moveTo(tx, 0); ctx.lineTo(tx - L * 0.26, -H * 0.55 + sway); ctx.lineTo(tx - L * 0.17, 0);
    ctx.lineTo(tx - L * 0.26, H * 0.55 + sway); ctx.closePath();
  } else if (species.tail === 'flow') {
    ctx.moveTo(tx, 0);
    ctx.bezierCurveTo(tx - L * 0.3, -H * 0.5 + sway, tx - L * 0.36, H * 0.2, tx - L * 0.28, H * 0.55 + sway);
    ctx.bezierCurveTo(tx - L * 0.14, H * 0.2, tx - L * 0.1, -H * 0.1, tx, 0);
  } else if (species.tail === 'shark') {
    ctx.moveTo(tx, 0); ctx.lineTo(tx - L * 0.24, -H * 0.7 + sway); ctx.lineTo(tx - L * 0.1, H * 0.1);
    ctx.lineTo(tx - L * 0.18, H * 0.4 + sway); ctx.closePath();
  } else if (species.tail === 'point') {
    ctx.moveTo(tx, 0); ctx.lineTo(tx - L * 0.3, sway); ctx.lineTo(tx, H * 0.16); ctx.closePath();
  } else if (species.tail === 'square') {
    ctx.moveTo(tx, -H * 0.1); ctx.lineTo(tx - L * 0.22, -H * 0.42 + sway);
    ctx.lineTo(tx - L * 0.22, H * 0.42 + sway); ctx.lineTo(tx, H * 0.1); ctx.closePath();
  } else {
    ctx.moveTo(tx, 0);
    ctx.bezierCurveTo(tx - L * 0.22, -H * 0.5 + sway, tx - L * 0.22, H * 0.5 + sway, tx, 0);
  }
  ctx.fill();

  // Body: a tapered almond from tail to snout.
  const grad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
  grad.addColorStop(0, dark); grad.addColorStop(0.45, mid); grad.addColorStop(1, light);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-L * 0.5, 0);
  ctx.bezierCurveTo(-L * 0.25, -H * 0.55, L * 0.18, -H * 0.52, L * 0.5, -H * 0.08);
  ctx.bezierCurveTo(L * 0.54, 0, L * 0.54, 0, L * 0.5, H * 0.08);
  ctx.bezierCurveTo(L * 0.18, H * 0.52, -L * 0.25, H * 0.55, -L * 0.5, 0);
  ctx.fill();

  // Dorsal fin.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-L * 0.12, -H * 0.42);
  ctx.quadraticCurveTo(L * 0.05, -H * 0.78, L * 0.22, -H * 0.4);
  ctx.quadraticCurveTo(L * 0.05, -H * 0.3, -L * 0.12, -H * 0.42);
  ctx.fill();

  // Pattern, clipped to the body.
  if (!silhouette && species.pattern !== 'plain') {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-L * 0.5, 0);
    ctx.bezierCurveTo(-L * 0.25, -H * 0.55, L * 0.18, -H * 0.52, L * 0.5, -H * 0.08);
    ctx.bezierCurveTo(L * 0.54, 0, L * 0.54, 0, L * 0.5, H * 0.08);
    ctx.bezierCurveTo(L * 0.18, H * 0.52, -L * 0.25, H * 0.55, -L * 0.5, 0);
    ctx.clip();
    ctx.globalAlpha = alpha * 0.55;
    ctx.fillStyle = dark;
    if (species.pattern === 'stripes') {
      for (let i = 0; i < 5; i++) {
        const sx = -L * 0.3 + i * L * 0.16;
        ctx.beginPath(); ctx.ellipse(sx, 0, L * 0.03, H * 0.55, 0.25, 0, Math.PI * 2); ctx.fill();
      }
    } else if (species.pattern === 'bands') {
      for (let i = 0; i < 4; i++) ctx.fillRect(-L * 0.34 + i * L * 0.2, -H / 2, L * 0.07, H);
    } else if (species.pattern === 'spots') {
      const spots = [[-0.3, -0.12], [-0.12, 0.1], [0.04, -0.18], [0.16, 0.06], [-0.2, 0.2], [0.28, -0.05]];
      for (const [px, py] of spots) {
        ctx.beginPath(); ctx.arc(px * L, py * H, H * 0.09, 0, Math.PI * 2); ctx.fill();
      }
    } else if (species.pattern === 'patch') {
      ctx.fillStyle = mid;
      ctx.beginPath(); ctx.ellipse(-L * 0.18, -H * 0.1, L * 0.16, H * 0.3, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.ellipse(L * 0.14, H * 0.12, L * 0.12, H * 0.24, -0.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Pectoral fin, gill line, eye, mouth.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(L * 0.12, H * 0.08);
  ctx.quadraticCurveTo(L * 0.02, H * 0.42, L * 0.2, H * 0.34);
  ctx.quadraticCurveTo(L * 0.22, H * 0.14, L * 0.12, H * 0.08);
  ctx.fill();
  if (!silhouette) {
    ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1, size * 0.02); ctx.globalAlpha = alpha * 0.7;
    ctx.beginPath(); ctx.arc(L * 0.3, 0, H * 0.34, -1.1, 1.1); ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#10202a';
    ctx.beginPath(); ctx.arc(L * 0.38, -H * 0.12, Math.max(1.4, size * 0.045), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(L * 0.395, -H * 0.15, Math.max(0.6, size * 0.016), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#10202a'; ctx.lineWidth = Math.max(1, size * 0.018);
    ctx.beginPath(); ctx.arc(L * 0.5, H * 0.02, H * 0.1, 0.4, 2.2); ctx.stroke();
    if (species.id === 'catfish') {
      ctx.lineWidth = Math.max(1, size * 0.02);
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(L * 0.48, H * 0.06 * s);
        ctx.quadraticCurveTo(L * 0.62, H * 0.2 * s, L * 0.58, H * 0.34 * s); ctx.stroke();
      }
    }
    if (species.id === 'angler') {
      ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1, size * 0.025);
      ctx.beginPath(); ctx.moveTo(L * 0.34, -H * 0.3);
      ctx.quadraticCurveTo(L * 0.5, -H * 0.62, L * 0.6, -H * 0.5); ctx.stroke();
      const glow = ctx.createRadialGradient(L * 0.6, -H * 0.5, 0, L * 0.6, -H * 0.5, size * 0.22);
      glow.addColorStop(0, 'rgba(255,240,170,0.95)'); glow.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(L * 0.6, -H * 0.5, size * 0.22, 0, Math.PI * 2); ctx.fill();
    }
    if (shiny) {
      ctx.fillStyle = 'rgba(255,255,210,0.85)';
      for (let i = 0; i < 5; i++) {
        const sx = Math.sin(i * 2.4 + wag) * L * 0.3;
        const sy = Math.cos(i * 1.7) * H * 0.25;
        ctx.beginPath(); ctx.arc(sx, sy, size * 0.03, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.restore();
}
