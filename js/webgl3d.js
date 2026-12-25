// Renderizador WebGL 3D PBR em tempo real — Vidro Cristal Liso, Líquido Vibrante e Iluminação de Estúdio (v6)
(() => {
  const AB = (window.AteABorda = window.AteABorda || {});

  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `
    precision highp float;

    varying vec2 vUv;

    uniform vec2 uRes;
    uniform float uTime;
    uniform sampler2D uProfileTex; // R = perfil normalizado em [uMinW..uMaxW], G = slope suave
    uniform float uMinW;
    uniform float uMaxW;

    // Geometria do recipiente
    uniform float uAspect;
    uniform float uHasStem;
    uniform float uHasHandle;
    uniform float uEnterOffset;
    uniform vec2 uShake;
    uniform float uCamYaw;
    uniform float uIsHome;

    // Estado do fluido
    uniform float uLiquidU;
    uniform float uTotalU;
    uniform float uTargetU;
    uniform float uWaveAmp;
    uniform float uStreamTop;
    uniform float uStreamBot;
    uniform float uStreamWidth;
    uniform float uSpoutTilt;
    uniform float uFrostAlpha;
    uniform float uIceCount;
    uniform float uBobaOn;
    uniform float uFever;

    // Paleta
    uniform vec3 uBgTop;
    uniform vec3 uBgBot;
    uniform vec3 uTableCol;
    uniform vec3 uDrinkTop;
    uniform vec3 uDrinkMid;
    uniform vec3 uDrinkDeep;
    uniform vec3 uFoamCol;
    uniform vec3 uAccent;
    uniform float uIsDark;

    float getYBot() { return mix(-0.78, -0.30, uHasStem); }
    float getYTop() { return 0.56; }
    float getTableY() { return -0.84; }

    // Interpolação cúbica suave sobre a textura de perfil (elimina 100% qualquer faixa horizontal!)
    float sampleRadius(float u) {
      float uc = clamp(u, 0.004, 0.996);
      float N = 256.0;
      float f = uc * (N - 1.0);
      float i0 = floor(f);
      float t = fract(f);
      // Suavização hermite sobre 4 amostras vizinhas
      float w0 = texture2D(uProfileTex, vec2((i0 - 0.5) / N, 0.5)).r;
      float w1 = texture2D(uProfileTex, vec2((i0 + 0.5) / N, 0.5)).r;
      float w2 = texture2D(uProfileTex, vec2((i0 + 1.5) / N, 0.5)).r;
      float w3 = texture2D(uProfileTex, vec2((i0 + 2.5) / N, 0.5)).r;
      // Catmull-Rom suave
      float t2 = t * t;
      float t3 = t2 * t;
      float normW = 0.5 * (
        (2.0 * w1) +
        (-w0 + w2) * t +
        (2.0 * w0 - 5.0 * w1 + 4.0 * w2 - w3) * t2 +
        (-w0 + 3.0 * w1 - 3.0 * w2 + w3) * t3
      );
      float raw = mix(uMinW, uMaxW, clamp(normW, 0.0, 1.0));
      float h = getYTop() - getYBot();
      float scaleW = h / max(0.80, uAspect);
      return max(0.10, raw * scaleW * 0.94);
    }

    float sdTorus(vec3 p, vec2 t) {
      vec2 q = vec2(length(p.xz) - t.x, p.y);
      return length(q) - t.y;
    }

    float sdRoundBox(vec3 p, vec3 b, float r) {
      vec3 q = abs(p) - b;
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
    }

    float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
      vec3 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
      return length(pa - ba * h) - r;
    }

    // SDF do vidro cristal 3D
    float sdGlassOuter(vec3 p) {
      float yBot = getYBot();
      float yTop = getYTop();
      float h = yTop - yBot;
      float u = clamp((p.y - yBot) / h, 0.0, 1.0);
      float rProf = sampleRadius(u);
      float pr = length(p.xz);

      float wallThick = 0.032;
      float dSide = abs(pr - rProf) - wallThick * 0.5;
      float dCapTop = p.y - yTop;
      float dCapBot = yBot - p.y;
      float dWall = max(dSide, max(dCapTop, dCapBot));

      // Borda superior arredondada de cristal
      float rTop = sampleRadius(1.0);
      float dRim = sdTorus(p - vec3(0.0, yTop, 0.0), vec2(rTop, wallThick * 0.62));
      float d = min(dWall, dRim);

      // Fundo grosso de cristal lapidado
      float rBot = sampleRadius(0.0);
      vec2 qBot = vec2(pr - (rBot - 0.02), abs(p.y - (yBot + 0.032)) - 0.052);
      float dBase = length(max(qBot, 0.0)) + min(max(qBot.x, qBot.y), 0.0) - 0.022;
      d = min(d, dBase);

      if (uHasStem > 0.5) {
        float tableY = getTableY();
        float dStem = sdCapsule(p, vec3(0.0, tableY + 0.03, 0.0), vec3(0.0, yBot, 0.0), 0.032);
        vec2 qFoot = vec2(pr - 0.34, abs(p.y - (tableY + 0.022)) - 0.016);
        float dFoot = length(max(qFoot, 0.0)) + min(max(qFoot.x, qFoot.y), 0.0) - 0.016;
        d = min(d, min(dStem, dFoot));
      }

      if (uHasHandle > 0.5) {
        float rMid = sampleRadius(0.5);
        vec3 hp = p - vec3(rMid + 0.03, (yBot + yTop) * 0.5, 0.0);
        float dH = length(vec2(length(hp.xy) - 0.27, hp.z)) - 0.048;
        dH = max(dH, -hp.x + 0.02);
        d = min(d, dH);
      }

      return d * 0.72;
    }

    float waveDisp(vec2 xz) {
      float rad = length(xz);
      float ripple = sin(rad * 18.0 - uTime * 11.0) * exp(-rad * 2.2) * uWaveAmp * 0.042;
      float slosh = sin(xz.x * 5.0 + uTime * 4.2) * cos(xz.y * 5.0 - uTime * 3.6) * uWaveAmp * 0.016;
      float meniscus = smoothstep(0.93, 1.0, uTotalU) * max(0.0, 0.05 * (1.0 - rad * rad * 2.8));
      return ripple + slosh + meniscus;
    }

    float sdLiquid(vec3 p) {
      if (uTotalU <= 0.004) return 10.0;
      float yBot = getYBot() + 0.055;
      float yTop = getYTop();
      float h = yTop - getYBot();
      float surfY = getYBot() + min(1.03, uTotalU) * h + waveDisp(p.xz);

      float u = clamp((p.y - getYBot()) / h, 0.0, 1.0);
      float rInner = max(0.05, sampleRadius(u) - 0.030);
      float pr = length(p.xz);

      float dRad = pr - rInner;
      float dTop = p.y - surfY;
      float dBot = yBot - p.y;
      return max(dRad, max(dTop, dBot)) * 0.78;
    }

    // Bico cromado elegante posicionado ABAIXO do HUD (e oculto na Home para o título brilhar limpo!)
    float sdSpout(vec3 p) {
      if (uIsHome > 0.5) return 10.0;
      vec3 sp = p - vec3(0.0, 0.82, 0.0);
      float c = cos(uSpoutTilt * 0.14), s = sin(uSpoutTilt * 0.14);
      sp.xy = mat2(c, -s, s, c) * sp.xy;

      // Cabeça compacta de bico espresso metálico abaixo do HUD
      float dCap = sdCapsule(sp, vec3(0.0, 0.09, 0.0), vec3(0.0, -0.02, 0.0), 0.084);
      float dRing = sdTorus(sp - vec3(0.0, 0.04, 0.0), vec2(0.094, 0.020));
      float dNoz = sdCapsule(sp, vec3(0.0, -0.02, 0.0), vec3(0.0, -0.09, 0.0), 0.040);
      return min(dCap, min(dRing, dNoz)) * 0.85;
    }

    float sdStream(vec3 p) {
      if (uStreamWidth <= 0.001) return 10.0;
      float yTop = uStreamTop;
      float yBot = uStreamBot;
      if (yTop <= yBot + 0.01) return 10.0;
      float t = clamp((p.y - yBot) / max(0.05, yTop - yBot), 0.0, 1.0);
      float r = uStreamWidth * mix(0.76, 1.05, t) * (1.0 + 0.08 * sin(p.y * 28.0 + uTime * 26.0));
      return sdCapsule(p, vec3(0.0, yBot, 0.0), vec3(0.0, yTop, 0.0), r) * 0.85;
    }

    float sdIce(vec3 p) {
      if (uIceCount < 0.5) return 10.0;
      float yBot = getYBot();
      float h = getYTop() - yBot;
      float surfU = max(0.12, min(0.94, uTotalU - 0.05));
      float surfY = yBot + surfU * h;
      float maxR = max(0.08, sampleRadius(surfU) - 0.13);
      float d = 10.0;
      for (int i = 0; i < 4; i++) {
        if (float(i) >= uIceCount) break;
        float fi = float(i);
        float ang = fi * 1.65 + uTime * 0.28 + 0.4;
        float rad = maxR * (0.42 + 0.36 * mod(fi, 2.0));
        float bob = sin(uTime * 3.1 + fi * 2.1) * (0.014 + uWaveAmp * 0.028);
        vec3 ip = p - vec3(cos(ang) * rad, surfY + bob, sin(ang) * rad);
        float ca = cos(ang + 0.5), sa = sin(ang + 0.5);
        ip.xz = mat2(ca, -sa, sa, ca) * ip.xz;
        ip.xy = mat2(0.92, -0.38, 0.38, 0.92) * ip.xy;
        d = min(d, sdRoundBox(ip, vec3(0.068), 0.020));
      }
      return d * 0.85;
    }

    float sdBoba(vec3 p) {
      if (uBobaOn < 0.5 || uHasStem > 0.5) return 10.0;
      float yBot = getYBot() + 0.10;
      float maxR = max(0.08, sampleRadius(0.04) - 0.10);
      float d = 10.0;
      for (int i = 0; i < 7; i++) {
        float fi = float(i);
        float ang = fi * 0.92 + 0.2;
        float rad = (i == 0) ? 0.0 : maxR * (0.55 + 0.35 * sin(fi * 3.1));
        vec3 bp = p - vec3(cos(ang) * rad, yBot + 0.022 * mod(fi, 2.0), sin(ang) * rad);
        d = min(d, length(bp) - 0.052);
      }
      return d;
    }

    float sdTargetRing(vec3 p) {
      if (uIsHome > 0.5) return 10.0;
      float yBot = getYBot();
      float h = getYTop() - yBot;
      float ty = yBot + uTargetU * h;
      float tr = sampleRadius(uTargetU) + 0.042;
      return sdTorus(p - vec3(0.0, ty, 0.0), vec2(tr, 0.011));
    }

    // Normais ultra-suaves (epsilon ligeiramente maior em Y suaviza qualquer micro-degrau)
    vec3 calcNormalGlass(vec3 p) {
      float ex = 0.004;
      float ey = 0.012;
      return normalize(vec3(
        (sdGlassOuter(p + vec3(ex, 0.0, 0.0)) - sdGlassOuter(p - vec3(ex, 0.0, 0.0))) / ex,
        (sdGlassOuter(p + vec3(0.0, ey, 0.0)) - sdGlassOuter(p - vec3(0.0, ey, 0.0))) / ey,
        (sdGlassOuter(p + vec3(0.0, 0.0, ex)) - sdGlassOuter(p - vec3(0.0, 0.0, ex))) / ex
      ));
    }

    vec3 calcNormalLiquid(vec3 p) {
      float ex = 0.004;
      float ey = 0.010;
      return normalize(vec3(
        (sdLiquid(p + vec3(ex, 0.0, 0.0)) - sdLiquid(p - vec3(ex, 0.0, 0.0))) / ex,
        (sdLiquid(p + vec3(0.0, ey, 0.0)) - sdLiquid(p - vec3(0.0, ey, 0.0))) / ey,
        (sdLiquid(p + vec3(0.0, 0.0, ex)) - sdLiquid(p - vec3(0.0, 0.0, ex))) / ex
      ));
    }

    vec3 calcNormalSpout(vec3 p) {
      vec2 e = vec2(0.003, 0.0);
      return normalize(vec3(
        sdSpout(p + e.xyy) - sdSpout(p - e.xyy),
        sdSpout(p + e.yxy) - sdSpout(p - e.yxy),
        sdSpout(p + e.yyx) - sdSpout(p - e.yyx)
      ));
    }

    vec3 calcNormalStream(vec3 p) {
      vec2 e = vec2(0.003, 0.0);
      return normalize(vec3(
        sdStream(p + e.xyy) - sdStream(p - e.xyy),
        sdStream(p + e.yxy) - sdStream(p - e.yxy),
        sdStream(p + e.yyx) - sdStream(p - e.yyx)
      ));
    }

    vec3 calcNormalIce(vec3 p) {
      vec2 e = vec2(0.003, 0.0);
      return normalize(vec3(
        sdIce(p + e.xyy) - sdIce(p - e.xyy),
        sdIce(p + e.yxy) - sdIce(p - e.yxy),
        sdIce(p + e.yyx) - sdIce(p - e.yyx)
      ));
    }

    // Estúdio fotográfico de produto com softboxes verticais nítidos e alto contraste
    vec3 sampleStudioEnv(vec3 rd) {
      vec3 bg = mix(uBgBot * 0.85, uBgTop, smoothstep(-0.3, 0.65, rd.y));
      // Softbox lateral esquerdo nítido (típico de foto comercial de bebidas!)
      float sb1 = smoothstep(0.72, 0.94, dot(rd, normalize(vec3(-0.80, 0.22, 0.55))));
      // Softbox lateral direito de recorte
      float sb2 = smoothstep(0.78, 0.96, dot(rd, normalize(vec3(0.84, 0.30, 0.44))));
      // Faixa luminosa de teto
      float sbTop = smoothstep(0.68, 0.96, rd.y);
      vec3 lightCol = vec3(1.0, 0.99, 0.97);
      return bg + lightCol * (sb1 * 1.9 + sb2 * 1.3 + sbTop * 0.55);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
      uv += uShake;

      // Enquadramento limpo: deixa folga generosa no topo para o HUD/Título e embaixo para os botões!
      float camDist = mix(3.75, 4.15, uIsHome);
      float camY = mix(0.48, 0.44, uIsHome);
      vec3 ro = vec3(sin(uCamYaw) * camDist, camY, cos(uCamYaw) * camDist);
      vec3 target = vec3(0.0, mix(0.04, 0.02, uIsHome), 0.0);

      vec3 fwd = normalize(target - ro);
      vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(right, fwd);
      vec3 rd = normalize(fwd * 1.58 + right * uv.x + up * uv.y);

      // 1. Fundo de estúdio com vinheta rica + bancada 3D
      float vig = 1.0 - dot(uv * 0.72, uv * 0.72) * 0.32;
      vec3 col = mix(uBgBot, uBgTop, clamp(vUv.y, 0.0, 1.0)) * vig;

      float centerGlow = exp(-dot(uv - vec2(0.0, -0.02), uv - vec2(0.0, -0.02)) * 3.4);
      col += uAccent * centerGlow * mix(0.10, 0.28, uFever);

      float tableY = getTableY();
      float tTable = 100.0;
      if (rd.y < -0.001) {
        float tt = (tableY - ro.y) / rd.y;
        if (tt > 0.0 && tt < 22.0) {
          tTable = tt;
          vec3 tp = ro + rd * tt;
          float distXZ = length(tp.xz);
          float baseR = (uHasStem > 0.5) ? 0.35 : (sampleRadius(0.0) + 0.05);

          float fade = exp(-distXZ * 0.16);
          vec3 tCol = mix(uBgBot * 0.86, uTableCol, fade);

          // Sombra de contato nítida + sombra projetada
          float ao = smoothstep(baseR * 0.40, baseR * 1.48, distXZ);
          float keyShadow = smoothstep(baseR * 0.50, baseR * 1.60, length(tp.xz - vec2(0.18, -0.14)));
          tCol *= mix(0.38, 1.0, ao * 0.52 + keyShadow * 0.48);

          // Cáustica colorida intensa atravessando a bebida até a mesa!
          if (uTotalU > 0.05) {
            float caust = exp(-dot(tp.xz - vec2(0.22, -0.16), tp.xz - vec2(0.22, -0.16)) * 4.2);
            tCol += uDrinkTop * caust * min(0.55, uTotalU * 0.50);
          }

          vec3 refl = reflect(rd, vec3(0.0, 1.0, 0.0));
          tCol = mix(tCol, sampleStudioEnv(refl) * 0.65, 0.14 * fade);
          col = tCol;
        }
      }

      vec3 objOff = vec3(0.0, -uEnterOffset * 0.65, 0.0);

      // 2. Raymarch do interior (Líquido + Gelo + Boba + Jato + Bico 3D)
      float tInt = 0.0;
      int hitInt = 0;
      vec3 pInt = vec3(0.0);
      for (int i = 0; i < 64; i++) {
        vec3 p = ro + rd * tInt - objOff;
        float dL = sdLiquid(p);
        float dSp = sdSpout(p);
        float dSt = sdStream(p);
        float dIc = sdIce(p);
        float dBo = sdBoba(p);

        float d = dL;
        int mat = 1;
        if (dSp < d) { d = dSp; mat = 2; }
        if (dSt < d) { d = dSt; mat = 3; }
        if (dIc < d) { d = dIc; mat = 4; }
        if (dBo < d) { d = dBo; mat = 5; }

        if (d < 0.0025) {
          hitInt = mat;
          pInt = p;
          break;
        }
        tInt += max(d, 0.004);
        if (tInt > min(tTable, 9.0)) break;
      }

      vec3 keyDir = normalize(vec3(-0.65, 0.72, 0.58));
      vec3 rimDir = normalize(vec3(0.78, 0.42, -0.45));

      if (hitInt == 1) {
        vec3 n = calcNormalLiquid(pInt);
        float h = getYTop() - getYBot();
        float uPos = clamp((pInt.y - getYBot()) / h, 0.0, 1.05);
        float foamMask = smoothstep(uLiquidU - 0.014, uLiquidU + 0.022, uPos);
        if (uTotalU - uLiquidU < 0.022) {
          foamMask = smoothstep(uTotalU - 0.022, uTotalU - 0.002, uPos);
        }

        // Cores ricas e saturadas com subsurface scattering luminoso
        vec3 baseCol = mix(uDrinkDeep, uDrinkMid, smoothstep(0.0, 0.62, uPos));
        baseCol = mix(baseCol, uDrinkTop, smoothstep(0.58, 0.98, uPos));
        baseCol = mix(baseCol, uFoamCol, foamMask);

        float diff = max(0.0, dot(n, keyDir));
        float backGlow = pow(clamp(1.0 - abs(pInt.x) * 1.4, 0.0, 1.0), 1.6) * (1.0 - foamMask * 0.8);
        float fres = pow(1.0 - max(0.0, dot(n, -rd)), 3.0);
        float spec = pow(max(0.0, dot(reflect(-keyDir, n), -rd)), mix(72.0, 18.0, foamMask));

        vec3 liqCol = baseCol * (0.46 + 0.62 * diff);
        liqCol += uDrinkTop * backGlow * 0.30;
        liqCol += sampleStudioEnv(reflect(rd, n)) * fres * mix(0.36, 0.12, foamMask);
        liqCol += vec3(1.0, 0.99, 0.96) * spec * mix(0.95, 0.28, foamMask);
        col = liqCol;
      } else if (hitInt == 2) {
        // Bico metálico escuro/dourado com reflexo especular nítido
        vec3 n = calcNormalSpout(pInt);
        vec3 refl = sampleStudioEnv(reflect(rd, n));
        float fres = pow(1.0 - max(0.0, dot(n, -rd)), 2.2);
        vec3 metalTint = mix(vec3(0.42, 0.36, 0.32), vec3(0.75, 0.78, 0.88), uIsDark);
        float spec = pow(max(0.0, dot(reflect(-keyDir, n), -rd)), 56.0);
        col = refl * metalTint * (0.65 + 0.45 * fres) + vec3(1.0, 0.97, 0.92) * spec * 1.1;
      } else if (hitInt == 3) {
        vec3 n = calcNormalStream(pInt);
        float diff = max(0.0, dot(n, keyDir));
        float spec = pow(max(0.0, dot(reflect(-keyDir, n), -rd)), 80.0);
        col = mix(uDrinkMid, uDrinkTop, 0.45 + 0.5 * diff) + vec3(1.0) * spec * 1.05;
      } else if (hitInt == 4) {
        vec3 n = calcNormalIce(pInt);
        float fres = pow(1.0 - max(0.0, dot(n, -rd)), 2.4);
        float spec = pow(max(0.0, dot(reflect(-keyDir, n), -rd)), 90.0);
        vec3 iceCol = mix(uDrinkTop * 0.65 + vec3(0.35, 0.48, 0.55), vec3(0.94, 0.99, 1.0), 0.42 + 0.55 * fres);
        col = iceCol + vec3(1.0) * spec * 1.0;
      } else if (hitInt == 5) {
        vec3 n = normalize(pInt - vec3(pInt.x, getYBot() + 0.10, pInt.z));
        float spec = pow(max(0.0, dot(reflect(-keyDir, n), -rd)), 48.0);
        col = vec3(0.11, 0.06, 0.04) + uDrinkDeep * 0.22 + vec3(1.0, 0.96, 0.90) * spec * 0.85;
      }

      // 3. Raymarch do VIDRO CRISTAL 3D EXTERNO (borda escura refrativa realista + reflexos de softbox!)
      float tGlass = 0.0;
      bool hitGlass = false;
      vec3 pGlass = vec3(0.0);
      for (int i = 0; i < 64; i++) {
        vec3 p = ro + rd * tGlass - objOff;
        float dG = sdGlassOuter(p);
        if (dG < 0.0025) {
          hitGlass = true;
          pGlass = p;
          break;
        }
        tGlass += max(dG, 0.004);
        if (tGlass > min(tTable, 9.0)) break;
      }

      if (hitGlass && (hitInt == 0 || tGlass <= tInt + 0.06)) {
        vec3 n = calcNormalGlass(pGlass);
        float ndv = max(0.0, dot(n, -rd));
        float fres = pow(1.0 - ndv, 2.8);
        vec3 reflCol = sampleStudioEnv(reflect(rd, n));
        float specKey = pow(max(0.0, dot(reflect(-keyDir, n), -rd)), 110.0);
        float specRim = pow(max(0.0, dot(reflect(-rimDir, n), -rd)), 54.0);

        float h = getYTop() - getYBot();
        float uG = clamp((pGlass.y - getYBot()) / h, 0.0, 1.0);
        float frostMask = uFrostAlpha * smoothstep(0.42, 0.56, uG);

        // Em vidro real sobre fundo claro, as bordas rasantes têm absorção escura nítida + brilho branco!
        vec3 edgeTint = mix(vec3(0.32, 0.36, 0.42), vec3(0.75, 0.92, 1.0), uIsDark);
        vec3 glassSurf = mix(reflCol, edgeTint, fres * mix(0.48, 0.12, uIsDark));
        vec3 frostCol = mix(vec3(0.95, 0.93, 0.90), vec3(0.22, 0.20, 0.32), uIsDark);
        glassSurf = mix(glassSurf, frostCol, frostMask * 0.88);

        float glassAlpha = clamp(0.08 + fres * 0.68 + frostMask * 0.82, 0.0, 0.96);
        col = mix(col, glassSurf, glassAlpha);
        col += vec3(1.0, 0.99, 0.97) * (specKey * 1.45 + specRim * 0.65) * (1.0 - frostMask * 0.7);
      }

      // 4. Anel 3D brilhante de alvo envolvendo o exterior do copo!
      if (uIsHome < 0.5) {
        float tRing = 0.0;
        for (int i = 0; i < 42; i++) {
          vec3 p = ro + rd * tRing - objOff;
          float dR = sdTargetRing(p);
          if (dR < 0.0025) {
            if (tRing < tGlass + 0.08 || !hitGlass) {
              float ang = atan(p.z, p.x);
              float dash = smoothstep(-0.15, 0.15, sin(ang * 14.0));
              float nearPulse = smoothstep(0.16, 0.0, abs(uTotalU - uTargetU));
              vec3 ringCol = mix(uAccent, vec3(1.0, 0.96, 0.88), nearPulse * 0.42);
              col = mix(col, ringCol * (1.15 + nearPulse * 0.45), 0.95 * (0.35 + 0.65 * dash));
            }
            break;
          }
          tRing += max(dR, 0.005);
          if (tRing > 8.0) break;
        }
      }

      // Contraste fotográfico equilibrado sem lavar as cores
      col = col / (col + vec3(0.72));
      col = pow(clamp(col * 1.18, 0.0, 1.0), vec3(0.92));

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function hexToRgb(hex) {
    if (!hex || hex[0] !== '#') return [1, 0.6, 0.3];
    const h = hex.length === 4
      ? hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3]
      : hex.slice(1, 7);
    const n = parseInt(h, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  class WebGL3DRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
      });
      this.ok = false;
      this.minW = 0.1;
      this.maxW = 0.5;
      if (!this.gl) return;
      this.init();
    }

    init() {
      const gl = this.gl;
      const vs = this.compile(gl.VERTEX_SHADER, VERT_SRC);
      const fs = this.compile(gl.FRAGMENT_SHADER, FRAG_SRC);
      if (!vs || !fs) return;

      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.error('WebGL link error:', gl.getProgramInfoLog(prog));
        return;
      }

      this.prog = prog;
      gl.useProgram(prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      this.profileTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.profileTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      this.u = {};
      const names = [
        'uRes', 'uTime', 'uProfileTex', 'uMinW', 'uMaxW',
        'uAspect', 'uHasStem', 'uHasHandle',
        'uEnterOffset', 'uShake', 'uCamYaw', 'uIsHome',
        'uLiquidU', 'uTotalU', 'uTargetU', 'uWaveAmp',
        'uStreamTop', 'uStreamBot', 'uStreamWidth', 'uSpoutTilt',
        'uFrostAlpha', 'uIceCount', 'uBobaOn', 'uFever',
        'uBgTop', 'uBgBot', 'uTableCol', 'uDrinkTop', 'uDrinkMid', 'uDrinkDeep',
        'uFoamCol', 'uAccent', 'uIsDark'
      ];
      for (const n of names) {
        this.u[n] = gl.getUniformLocation(prog, n);
      }
      gl.uniform1i(this.u.uProfileTex, 0);

      this.lastVesselId = null;
      this.ok = true;
    }

    compile(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('WebGL shader error:', gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    }

    uploadVesselProfile(vessel) {
      if (!this.ok || !vessel || vessel.id === this.lastVesselId) return;
      this.lastVesselId = vessel.id;
      const gl = this.gl;
      const N = 256;
      const vals = new Float32Array(N);
      let minW = Infinity;
      let maxW = -Infinity;
      for (let i = 0; i < N; i++) {
        const w = Math.max(0.06, Math.min(0.95, vessel.widthAt(i / (N - 1))));
        vals[i] = w;
        if (w < minW) minW = w;
        if (w > maxW) maxW = w;
      }
      // Garante faixa mínima para evitar divisão por zero em copos perfeitamente retos (Béquer)
      if (maxW - minW < 0.002) {
        minW -= 0.01;
        maxW += 0.01;
      }
      this.minW = minW;
      this.maxW = maxW;

      const data = new Uint8Array(N * 4);
      const span = maxW - minW;
      for (let i = 0; i < N; i++) {
        const norm = (vals[i] - minW) / span;
        const byte = Math.max(0, Math.min(255, Math.round(norm * 255)));
        data[i * 4] = byte;
        data[i * 4 + 1] = byte;
        data[i * 4 + 2] = byte;
        data[i * 4 + 3] = 255;
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.profileTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    }

    resize(w, h) {
      if (!this.ok) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const pw = Math.max(1, Math.round(w * dpr));
      const ph = Math.max(1, Math.round(h * dpr));
      if (this.canvas.width !== pw || this.canvas.height !== ph) {
        this.canvas.width = pw;
        this.canvas.height = ph;
      }
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    project3D(wx, wy, wz, camYaw, isHome, w, h) {
      const camDist = isHome ? 4.15 : 3.75;
      const camY = isHome ? 0.44 : 0.48;
      const roX = Math.sin(camYaw) * camDist;
      const roY = camY;
      const roZ = Math.cos(camYaw) * camDist;

      const tgtY = isHome ? 0.02 : 0.04;
      let fx = -roX, fy = tgtY - roY, fz = -roZ;
      const fl = Math.hypot(fx, fy, fz);
      fx /= fl; fy /= fl; fz /= fl;

      let rx = -fz, ry = 0, rz = fx;
      const rl = Math.hypot(rx, rz);
      rx /= rl; rz /= rl;

      const ux = ry * fz - rz * fy;
      const uy = rz * fx - rx * fz;
      const uz = rx * fy - ry * fx;

      const dx = wx - roX, dy = wy - roY, dz = wz - roZ;
      const depth = dx * fx + dy * fy + dz * fz;
      const px = dx * rx + dy * ry + dz * rz;
      const py = dx * ux + dy * uy + dz * uz;

      const scale = Math.min(w, h);
      const fov = 1.58;
      return {
        x: w * 0.5 + (px / Math.max(0.1, depth)) * fov * scale,
        y: h * 0.5 - (py / Math.max(0.1, depth)) * fov * scale
      };
    }

    render(state) {
      if (!this.ok) return;
      if (this.canvas.width < 2 || this.canvas.height < 2) {
        this.resize(window.innerWidth, window.innerHeight);
      }
      const gl = this.gl;
      const u = this.u;

      this.uploadVesselProfile(state.vessel);
      gl.useProgram(this.prog);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);

      gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
      gl.uniform1f(u.uTime, state.time);
      gl.uniform1f(u.uMinW, this.minW);
      gl.uniform1f(u.uMaxW, this.maxW);
      gl.uniform1f(u.uAspect, state.vessel.aspect);
      gl.uniform1f(u.uHasStem, state.vessel.hasStem ? 1.0 : 0.0);
      gl.uniform1f(u.uHasHandle, state.vessel.hasHandle ? 1.0 : 0.0);
      gl.uniform1f(u.uEnterOffset, state.enterOffset);
      gl.uniform2f(u.uShake, state.shakeX, state.shakeY);
      gl.uniform1f(u.uCamYaw, state.camYaw);
      gl.uniform1f(u.uIsHome, state.isHome ? 1.0 : 0.0);

      gl.uniform1f(u.uLiquidU, state.liquidOnlyU);
      gl.uniform1f(u.uTotalU, state.totalU);
      gl.uniform1f(u.uTargetU, state.targetU);
      gl.uniform1f(u.uWaveAmp, state.waveAmp);

      gl.uniform1f(u.uStreamTop, state.streamTop);
      gl.uniform1f(u.uStreamBot, state.streamBot);
      gl.uniform1f(u.uStreamWidth, state.streamWidth);
      gl.uniform1f(u.uSpoutTilt, state.spoutTilt);

      gl.uniform1f(u.uFrostAlpha, state.frostAlpha);
      gl.uniform1f(u.uIceCount, state.iceCount);
      gl.uniform1f(u.uBobaOn, state.bobaOn ? 1.0 : 0.0);
      gl.uniform1f(u.uFever, state.fever ? 1.0 : 0.0);

      const bgTop = hexToRgb(state.bgTop);
      const bgBot = hexToRgb(state.bgBot);
      const tableCol = hexToRgb(state.tableCol);
      const dTop = hexToRgb(state.drink.top);
      const dMid = hexToRgb(state.drink.mid);
      const dDeep = hexToRgb(state.drink.deep);
      const foam = hexToRgb(state.drink.foam || '#FFFDF5');
      const acc = hexToRgb(state.accent);

      gl.uniform3f(u.uBgTop, bgTop[0], bgTop[1], bgTop[2]);
      gl.uniform3f(u.uBgBot, bgBot[0], bgBot[1], bgBot[2]);
      gl.uniform3f(u.uTableCol, tableCol[0], tableCol[1], tableCol[2]);
      gl.uniform3f(u.uDrinkTop, dTop[0], dTop[1], dTop[2]);
      gl.uniform3f(u.uDrinkMid, dMid[0], dMid[1], dMid[2]);
      gl.uniform3f(u.uDrinkDeep, dDeep[0], dDeep[1], dDeep[2]);
      gl.uniform3f(u.uFoamCol, foam[0], foam[1], foam[2]);
      gl.uniform3f(u.uAccent, acc[0], acc[1], acc[2]);
      gl.uniform1f(u.uIsDark, state.isDark ? 1.0 : 0.0);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  AB.WebGL3DRenderer = WebGL3DRenderer;
})();
