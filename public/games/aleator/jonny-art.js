// Aleator – Jonnys Porträt mit den gezeichneten Bildern aus der Unreal-Version (assets/jonny/).
// 52 Stimmungen (emotions/<id>.png, 128 px) und 40 Posen (situations/<id>.png, 192 px), Daten in jonny-data.js.
// Pro Platz (Ecke, Shop, Angebot, Tutorial) gibt es einen "View" mit eigener Kamera: Zoom je Stimmung/Pose (Feder,
// Schnapp-Zoom, langsames Heranfahren), Bewegung (wippen, hüpfen, zittern, schütteln, schwanken), Kopfbewegung
// (nicken, neigen, wackeln), Atmen, Blinzeln, Sprech-Hüpfer, Farbwechsel des Rahmens, Blitz und Pixel-Auflösung beim
// Wechsel zwischen Porträt und Pose, Partikel je Stimmung. Fehlt ein Bild, zeichnet fallback() das alte 64-px-Porträt.
(() => {
  'use strict';
  const D = window.WG_JONNY_DATA;

  window.WGJonnyArt = function (K) {
    // K: { P, UI, eng, fallback(ctx, x, y, size, mood, talking, t), anims(), motion(), noFlash(), shake(px), emit(x, y, o), popup(x, y, text, o), base }
    const { P, UI } = K;
    const MOODS = {}, POSES = {};
    (D ? D.moods.moods : []).forEach((m) => { MOODS[m.id] = m; });
    (D ? D.poses.poses : []).forEach((p) => { POSES[p.id] = p; });
    const HAS = { emo: new Set(D ? D.images.emotions : []), sit: new Set(D ? D.images.situations : []) };
    const base = K.base || 'assets/jonny/';
    const imgs = new Map();
    function img(kind, id) {
      if (!HAS[kind === 'emotions' ? 'emo' : 'sit'].has(id)) return null;
      const key = kind + '/' + id;
      let im = imgs.get(key);
      if (!im) { im = new Image(); im.src = base + key + '.png'; imgs.set(key, im); }
      return im.complete && im.naturalWidth ? im : null;
    }
    // alle Bilder im Hintergrund vorladen, damit beim ersten Stimmungswechsel nichts fehlt
    function preload() { HAS.emo.forEach((id) => img('emotions', id)); HAS.sit.forEach((id) => img('situations', id)); }

    const mood = (id) => MOODS[id] || MOODS.neutral || { id: 'neutral', cps: 52, pitch: 520, camera: { zoom: 1, focus: 'head', ease: 'spring', time: 0.35 }, motion: 'bob' };
    const FOCUS = { face: [0.5, 0.4], hands: [0.5, 0.7], body: [0.5, 0.5], head: [0.5, 0.32] };
    const focusOf = (s) => FOCUS[s] || FOCUS.head;
    const shotOf = (c) => ({ zoom: c.zoom || 1, from: c.from || 0, focus: focusOf(c.focus), ease: c.ease || 'spring', time: c.time || 0.35 });
    // Pose zu einem Spielmoment (event:<name>)
    const poseForEvent = (ev) => { for (const p of Object.values(POSES)) if (p.built !== false && (p.triggers || []).includes('event:' + ev) && HAS.sit.has(p.id)) return p.id; return null; };
    const poseForLine = (id) => { for (const p of Object.values(POSES)) if ((p.triggers || []).includes('line:' + id) && HAS.sit.has(p.id)) return p.id; return null; };

    // ── View: Zustand eines Porträts ─────────────────────────────────────
    function view() {
      return { t: 0, mood: 'neutral', live: null, pose: null, poseUntil: 0, heldPose: null, shotKey: null, shotT0: -9, prevMood: null, pops: 0,
        shot: shotOf({}), camZoom: 1, camVel: 0, startZoom: 1, focus: [0.5, 0.32], poseIn: false, poseSwapT0: -9, lastBlip: -9, fxAcc: 0, firedPops: 0 };
    }
    const shownMood = (v) => v.live || v.mood || 'neutral';
    const activePose = (v) => (v.pose && v.t < v.poseUntil ? v.pose : v.heldPose);
    // Pose für d Sekunden (d <= 0: Standarddauer der Pose)
    function showPose(v, id, d) {
      const p = POSES[id];
      if (!p || !HAS.sit.has(id)) return false;
      const dur = d > 0 ? d : p.duration > 0 ? p.duration : D.poses.defaultDuration || 2.6;
      v.pose = id; v.poseUntil = v.t + dur;
      return true;
    }
    function clearPose(v) { v.pose = null; v.heldPose = null; }

    function update(v, dt) {
      v.t += dt;
      const poseNow = activePose(v), m = mood(shownMood(v));
      const moodOnPose = !!poseNow && (m.camera && m.camera.zoom > 1.01);
      const key = !poseNow ? shownMood(v) : moodOnPose ? poseNow + '|' + m.id : poseNow;
      if (key !== v.shotKey) {
        const isPose = !!poseNow;
        if (isPose !== v.poseIn) { v.poseSwapT0 = v.t; v.poseIn = isPose; }
        v.prevMood = v.shotKey && MOODS[v.shotKey] ? v.shotKey : v.prevMood || shownMood(v);
        v.shotKey = key; v.shotT0 = v.t;
        if (isPose && moodOnPose) { v.shot = shotOf(m.camera); v.shot.focus = [0.5, 0.2]; }
        else if (isPose) v.shot = shotOf(POSES[poseNow].camera || {});
        else { v.shot = shotOf(m.camera || {}); if (m.shake > 0 && v.pops > 0 && K.shake) K.shake(m.shake); }
        if (isPose && v.shot.focus[1] > 0.35 && v.shot.focus[1] < 0.45) v.shot.focus = [0.5, 0.2];
        if (v.shot.from > 0) v.camZoom = v.shot.from;
        if (v.shot.ease === 'slide') v.camZoom = v.shot.from > 0 ? v.shot.from : v.shot.zoom;
        v.startZoom = v.camZoom; v.camVel = 0; v.pops++;
      }
      const s = v.shot, k = s.time > 0 ? Math.min(1, Math.max(0, (v.t - v.shotT0) / s.time)) : 1;
      if (s.ease === 'slow') v.camZoom = v.startZoom + (s.zoom - v.startZoom) * k * k * (3 - 2 * k);
      else if (s.ease === 'out') v.camZoom = v.startZoom + (s.zoom - v.startZoom) * (1 - Math.pow(1 - k, 3));
      else if (s.ease === 'slide') v.camZoom = s.zoom;
      else {
        const snap = s.ease === 'snap', stiff = snap ? 900 : 160, damp = snap ? 36 : 25, h = Math.min(dt, 1 / 30);
        for (let i = 0; i < 2; i++) { v.camVel += (stiff * (s.zoom - v.camZoom) - damp * v.camVel) * h * 0.5; v.camZoom += v.camVel * h * 0.5; }
      }
      const f = 1 - Math.exp(-10 * dt);
      v.focus = [v.focus[0] + (s.focus[0] - v.focus[0]) * f, v.focus[1] + (s.focus[1] - v.focus[1]) * f];
    }

    function motion(v, m) {
      const t = v.t;
      switch (m.motion) {
        case 'bounce': return [0, -Math.abs(Math.sin(6 * t)) * 6, 1];
        case 'tremble': return [Math.sin(t * 61) > 0 ? 1 : -1, Math.sin(t * 47) > 0.3 ? 1 : 0, 1];
        case 'shake2': return [Math.sin(t * 53) * 2, Math.sin(t * 41) * 2, 1];
        case 'shake4': return [Math.sin(t * 53) * 4, Math.sin(t * 41) * 4, 1];
        case 'sway': return [Math.sin(t * 1.6) * 3, Math.sin(t * 2) * 2, 1];
        case 'zoom': return [0, 0, 1.3];
        default: return [0, Math.sin(2 * t) * 2, 1];
      }
    }
    const lerpHex = (a, b, k) => {
      const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
      const ch = (s) => Math.round(((pa >> s) & 255) + ((((pb >> s) & 255) - ((pa >> s) & 255)) * k));
      return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0');
    };
    const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) % 997 / 997; };

    // Porträt zeichnen. size = Innenmaß (Bildfläche), x/y = linke obere Ecke des Rahmens.
    // o: { talking, typing, tag, alpha, mirror, frame: false (ohne Rahmen) }
    function draw(ctx, v, x, y, size, o = {}) {
      const poseId = activePose(v), poseImg = poseId ? img('situations', poseId) : null;
      const poseDef = poseImg ? POSES[poseId] : null;
      const mId = poseDef && !o.talking ? poseDef.mood : shownMood(v);
      const m = mood(mId);
      const anim = K.anims(), mot = K.motion();
      const t = v.t, alpha = o.alpha === undefined ? 1 : o.alpha;
      let [ox, oy, mzoom] = mot ? motion(v, m) : [0, 0, 1];
      // Wechsel Porträt <-> Pose: von links hereinrutschen (outBack)
      const swapK = anim ? Math.min(1, Math.max(0, (t - v.poseSwapT0) / 0.32)) : 1;
      let slide = 0;
      if (anim && poseImg && swapK < 1) { const c1 = 1.2, c3 = c1 + 1, u = swapK - 1; slide = -(1 - (1 + c3 * u * u * u + c1 * u * u)) * (size + 40); }
      const X0 = Math.round(x + slide), fs = size + 8;
      // Rahmen: Füllung je Stimmung (weich überblendet), kurzes Aufblähen beim Wechsel
      const darkFill = P.PANEL_DARK;
      let fill = m.frame || darkFill;
      const shotK = Math.min(1, Math.max(0, (t - v.shotT0) / 0.3));
      if (anim && shotK < 1 && v.prevMood) fill = lerpHex(mood(v.prevMood).frame || darkFill, fill, shotK);
      const popK = Math.min(1, Math.max(0, (t - v.shotT0) / 0.25));
      const pop = anim ? 1 + 0.07 * (1 - popK) * (1 - popK) : 1;
      ctx.save();
      if (alpha < 1) ctx.globalAlpha *= alpha;
      if (o.frame !== false) {
        ctx.save();
        if (pop !== 1) { ctx.translate(X0 + fs / 2, y + fs / 2); ctx.scale(pop, pop); ctx.translate(-(X0 + fs / 2), -(y + fs / 2)); }
        UI.box(ctx, X0, y, fs, fs, { colour: fill, radius: 14, emboss: 4, outline: mId === 'furious' ? '#FF5A4A' : P.GOLD, outlineWidth: 2 });
        ctx.restore();
      }
      // Bild: Pose, sonst Stimmung (Sprech-/Blinzelbild, falls vorhanden) -> Ersatzkette -> altes Porträt
      let im = poseImg, native = 192, used = mId;
      if (!im) {
        im = img('emotions', mId);
        if (!im && m.fallback) { im = img('emotions', m.fallback); used = m.fallback; }
        if (!im) { im = img('emotions', 'neutral'); used = 'neutral'; }
        if (im) {
          native = im.naturalWidth || 128;
          const talkIm = img('emotions', used + '_talk'), blinkIm = img('emotions', used + '_blink');
          if (o.typing && talkIm && (t % 0.22) < 0.11) im = talkIm;
          if (!o.typing && blinkIm && (t % 3.7) < 0.12) im = blinkIm;
        }
      }
      const ix = X0 + 4, iy = y + 4;
      ctx.save();
      ctx.beginPath(); ctx.rect(X0 + 3, y + 3, fs - 6, fs - 6); ctx.clip();
      if (!im) {
        // altes 64-px-Porträt (Originalstimmung der Ersatzkette)
        K.fallback(ctx, ix, iy, size, m.original ? m.id : m.fallback || 'neutral', !!o.typing, t);
      } else {
        // ganzzahlig vergrößern (scharfe Pixel); kleiner als das Bild: glatt verkleinern statt abschneiden
        const small = size < native, baseSz = small ? size : Math.floor(size / native) * native;
        let zoom = anim ? Math.min(2.5, Math.max(0.5, v.camZoom)) : 1;
        if (!anim && mzoom > 1) zoom = 1.25;
        zoom = Math.round(zoom * 4) / 4;
        let szx = baseSz * zoom, szy = baseSz * zoom;
        if (anim) {
          const br = Math.sin(t * 1.7);
          szy *= 1 + 0.012 * br; szx *= 1 - 0.006 * br;
          if ((t % 3.7) < 0.12 && !o.typing && !poseImg) szy *= 0.975;
        }
        if (mot && !poseImg) { const kb = (t - v.lastBlip) / 0.08; if (kb >= 0 && kb < 1) oy += -2 * (1 - kb); }
        let angle = 0;
        if (anim && !poseImg) {
          const since = t - v.shotT0;
          if (m.tilt === 'jitter') ox += Math.sin(t * 67) > 0 ? 1 : -1;
          else if (m.tilt === 'shake') angle = Math.sin(t * 15) * 0.035;
          else if (m.tilt === 'nod') oy += Math.abs(Math.sin(t * 7)) * 3 * Math.max(0.25, 1 - since);
          else if (m.tilt === 'tilt') angle = 0.05 * Math.min(1, since / 0.3);
          else if (m.tilt === 'sway') angle = Math.sin(t * 1.4) * 0.04;
        }
        const focus = anim ? v.focus : [0.5, 0.32];
        let px, py;
        if (szx <= size) px = ix + (size - szx) / 2; else px = Math.min(ix, Math.max(ix + size - szx, ix + size / 2 - focus[0] * szx));
        if (szy <= size) py = iy + size - szy; else py = Math.min(iy, Math.max(iy + size - szy, iy + size * 0.45 - focus[1] * szy));
        if (!poseImg && mot) { px += ox; py += oy; } else if (poseImg && mot) py += Math.sin(2 * t) * 2;
        px = Math.round(px); py = Math.round(py);
        ctx.imageSmoothingEnabled = small;
        if (angle || o.mirror) {
          ctx.save();
          ctx.translate(px + szx * 0.5, py + szy * 0.85);
          if (angle) ctx.rotate(angle);
          if (o.mirror) ctx.scale(-1, 1);
          ctx.drawImage(im, -szx * 0.5, -szy * 0.85, szx, szy);
          ctx.restore();
        } else ctx.drawImage(im, px, py, Math.round(szx), Math.round(szy));
      }
      // Blitz beim Stimmungswechsel und Pixel-Auflösung beim Pose-Wechsel
      const fk = (t - v.shotT0) / 0.18;
      if (anim && !K.noFlash() && fk >= 0 && fk < 1 && v.pops > 1) { ctx.fillStyle = 'rgba(255,255,255,' + 0.4 * (1 - fk) + ')'; ctx.fillRect(X0 + 3, y + 3, fs - 6, fs - 6); }
      if (anim && swapK < 1 && v.pops > 1) {
        ctx.fillStyle = fill;
        for (let by = 0; by < fs - 6; by += 8) for (let bx = 0; bx < fs - 6; bx += 8) if (hash(bx, by) >= swapK) ctx.fillRect(X0 + 3 + bx, y + 3 + by, Math.min(8, fs - 6 - bx), Math.min(8, fs - 6 - by));
      }
      ctx.restore();
      if (o.tag) {
        UI.box(ctx, X0 + fs / 2 - 46, y + fs - 12, 92, 24, { colour: P.GOLD, radius: 8, emboss: 2 });
        UI.text(ctx, 'JONNY', X0 + fs / 2, y + fs, { size: 16, colour: P.BLACK, shadow: false });
      }
      ctx.restore();
      return { x: X0, y, w: fs, h: fs, mood: m };
    }

    // Partikel je Stimmung + Puff beim Wechsel (über die Partikel der Engine). rect = gezeichneter Rahmen.
    function fx(v, rect, dt) {
      if (!K.anims() || !K.emit || !rect) { v.firedPops = v.pops; return; }
      const m = mood(activePose(v) ? (POSES[activePose(v)] || {}).mood : shownMood(v));
      const ctr = [rect.x + rect.w / 2, rect.y + rect.h / 2], top = [ctr[0], rect.y + 10], side = [rect.x + rect.w - 22, rect.y + 34];
      if (v.pops !== v.firedPops) {
        v.firedPops = v.pops;
        if (v.pops > 1) K.emit(ctr[0], ctr[1], { count: 14, colours: [m.frame ? lighten(m.frame, 0.35) : P.GOLD, P.GOLD, '#FFFFFF'], speed: 220, size: 7, life: 0.45, shape: 'square', spread: Math.PI * 2 });
      }
      v.fxAcc += dt;
      if (!m.fx || v.fxAcc < 0.45) return;
      v.fxAcc = 0;
      const E = (at, colours, count, speed, size, life, shape, gravity, angle = -Math.PI / 2, spread = 0.8) => K.emit(at[0], at[1], { count, colours, speed, size, life, shape, gravity, angle, spread: spread * 2 });   // UE: ±spread
      switch (m.fx) {
        case 'sweat': E(side, ['#7CC4F0', '#FFFFFF'], 1, 60, 6, 0.8, 'circle', 420, 0.4, 0.4); break;
        case 'sparkle': E([top[0] + (Math.random() * 100 - 50), top[1] + 10], [P.GOLD, '#FFFFFF'], 2, 70, 8, 0.7, 'star', 0, -Math.PI / 2, Math.PI); break;
        case 'confetti': E(top, [P.RED, P.BLUE, P.GOLD, P.GREEN], 6, 260, 6, 1.0, 'square', 520, -Math.PI / 2, 0.9); break;
        case 'steam': E([rect.x + 18, rect.y + 40], ['#E8EEF2'], 2, 80, 8, 0.8, 'square', -120, -Math.PI / 2, 0.4); E(side, ['#E8EEF2'], 2, 80, 8, 0.8, 'square', -120, -Math.PI / 2, 0.4); break;
        case 'question': K.popup(side[0], side[1] - 10, '?', { colour: P.GOLD, textColour: '#FFFFFF', size: 18, life: 0.9 }); break;
        case 'bang': K.popup(side[0], side[1] - 10, '!', { colour: '#FFD23C', textColour: '#000000', size: 20, life: 0.7 }); break;
        case 'zzz': K.popup(side[0], side[1] - 10, 'z', { colour: '#3A4448', textColour: '#FFFFFF', size: 16, life: 1.2 }); break;
        case 'hearts': E(top, ['#FF6FA8', '#FFB0CC'], 2, 70, 9, 0.9, 'diamond', -60, -Math.PI / 2, 0.6); break;
        case 'tears': E([ctr[0] - 14, rect.y + 52], ['#7CC4F0'], 1, 40, 5, 0.7, 'circle', 380, Math.PI / 2, 0.3); E([ctr[0] + 14, rect.y + 52], ['#7CC4F0'], 1, 40, 5, 0.7, 'circle', 380, Math.PI / 2, 0.3); break;
        case 'rain': E([side[0], rect.y + 8], ['#9AA8B0'], 2, 30, 4, 0.6, 'square', 500, Math.PI / 2, 0.2); break;
        case 'stars': E(top, ['#FFD23C'], 2, 90, 8, 0.8, 'star', 0, 0, Math.PI); break;
        default:
      }
    }
    const lighten = (hex, k) => lerpHex(hex, '#FFFFFF', k);

    return { mood, moods: MOODS, poses: POSES, view, update, draw, fx, showPose, clearPose, activePose, shownMood, poseForEvent, poseForLine, preload,
      hasImage: (id) => HAS.emo.has(id), hasPose: (id) => HAS.sit.has(id) };
  };
})();
