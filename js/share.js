// Compartilhamento viral estilo Wordle (texto + emojis) e gerador de Card PNG 9:16 para Stories
(() => {
  const AB = (window.AteABorda = window.AteABorda || {});

  AB.buildShareText = function buildShareText({ mode, score, round, bestAcc, maxStreak, dailyResults }) {
    if (mode === 'daily' && dailyResults && dailyResults.length > 0) {
      const num = AB.getDailyNumber();
      const avg = dailyResults.reduce((s, r) => s + r.accuracy, 0) / dailyResults.length;
      const grid = dailyResults.map((r) => r.emoji).join('');
      const details = dailyResults
        .map((r, i) => `${i + 1}. ${r.emoji} ${r.overflowed ? 'Transbordou!' : `${r.accuracy.toFixed(1)}%`}`)
        .join('\n');
      return `🥂 Até a Borda — Diário #${num}\n${grid} · Média ${avg.toFixed(1)}%\n${details}\n\nConsegue chegar mais perto sem derramar 1 gota? 💧`;
    }

    const rank = AB.getRankBadge(score, bestAcc);
    return `🥂 Até a Borda — ${score} pts!\n${rank.icon} ${rank.title}\n🎯 Melhor gota: ${bestAcc.toFixed(1)}% · 🔥 Combo: ${maxStreak} · 🥤 Rodada ${round}\n\nDuvido bater meu recorde sem transbordar! 💧`;
  };

  AB.copyOrShareText = async function copyOrShareText(text) {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Até a Borda', text });
        return 'shared';
      } catch {
        // Fallback para área de transferência
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      return 'copied';
    }
  };

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  AB.generateStoryCard = async function generateStoryCard({ mode, score, round, bestAcc, maxStreak, dailyResults, theme }) {
    const W = 1080;
    const H = 1920;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, theme.bgTop);
    bgGrad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const halo = ctx.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.42, 540);
    halo.addColorStop(0, `${theme.accent}33`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    const isDark = Boolean(theme.dark);
    const ink = isDark ? '#FFF9F2' : '#261710';
    const muted = isDark ? 'rgba(255,245,235,0.68)' : 'rgba(56,34,20,0.62)';
    const cardBg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.82)';

    ctx.textAlign = 'center';
    ctx.fillStyle = theme.accent;
    ctx.font = '800 38px system-ui, -apple-system, sans-serif';
    ctx.fillText(mode === 'daily' ? `DESAFIO DIÁRIO #${AB.getDailyNumber()}` : 'DESAFIO DA GOTA EXATA', W / 2, 195);

    ctx.fillStyle = ink;
    ctx.font = '900 98px system-ui, -apple-system, sans-serif';
    ctx.fillText('ATÉ A BORDA', W / 2, 295);

    const gx = W / 2;
    const gy = 710;
    const gw = 260;
    const gh = 340;
    const drink = theme.drinks[0];

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(gx - gw * 0.54, gy - gh * 0.5);
    ctx.lineTo(gx - gw * 0.40, gy + gh * 0.5);
    ctx.lineTo(gx + gw * 0.40, gy + gh * 0.5);
    ctx.lineTo(gx + gw * 0.54, gy - gh * 0.5);
    ctx.closePath();
    ctx.clip();

    const liqGrad = ctx.createLinearGradient(0, gy - gh * 0.42, 0, gy + gh * 0.5);
    liqGrad.addColorStop(0, drink.top);
    liqGrad.addColorStop(0.55, drink.mid);
    liqGrad.addColorStop(1, drink.deep);
    ctx.fillStyle = liqGrad;
    ctx.fillRect(gx - gw, gy - gh * 0.43, gw * 2, gh * 1.1);

    ctx.fillStyle = drink.foam;
    ctx.beginPath();
    ctx.ellipse(gx, gy - gh * 0.43, gw * 0.56, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(60,36,20,0.34)';
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(gx - gw * 0.54, gy - gh * 0.5);
    ctx.lineTo(gx - gw * 0.40, gy + gh * 0.5);
    ctx.lineTo(gx + gw * 0.40, gy + gh * 0.5);
    ctx.lineTo(gx + gw * 0.54, gy - gh * 0.5);
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([16, 12]);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(gx - gw * 0.68, gy - gh * 0.43);
    ctx.lineTo(gx + gw * 0.68, gy - gh * 0.43);
    ctx.stroke();
    ctx.restore();

    const boxX = 110;
    const boxY = 980;
    const boxW = W - 220;
    const boxH = 560;
    roundRectPath(ctx, boxX, boxY, boxW, boxH, 48);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(80,45,20,0.1)';
    ctx.lineWidth = 4;
    ctx.stroke();

    if (mode === 'daily' && dailyResults && dailyResults.length > 0) {
      const avg = dailyResults.reduce((s, r) => s + r.accuracy, 0) / dailyResults.length;
      const rank = AB.getRankBadge(0, avg);

      ctx.fillStyle = theme.accent;
      ctx.font = '800 40px system-ui, -apple-system, sans-serif';
      ctx.fillText(`${rank.icon}  ${rank.title.toUpperCase()}`, W / 2, boxY + 95);

      ctx.fillStyle = ink;
      ctx.font = '900 144px system-ui, -apple-system, sans-serif';
      ctx.fillText(`${avg.toFixed(1)}%`, W / 2, boxY + 250);

      ctx.fillStyle = muted;
      ctx.font = '700 34px system-ui, -apple-system, sans-serif';
      ctx.fillText('PRECISÃO MÉDIA EM 5 COPOS', W / 2, boxY + 312);

      ctx.font = '700 68px system-ui, -apple-system, sans-serif';
      ctx.fillText(dailyResults.map((r) => r.emoji).join(' '), W / 2, boxY + 425);

      ctx.fillStyle = muted;
      ctx.font = '700 32px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        dailyResults.map((r) => (r.overflowed ? '💦' : `${Math.round(r.accuracy)}%`)).join('  ·  '),
        W / 2,
        boxY + 495
      );
    } else {
      const rank = AB.getRankBadge(score, bestAcc);

      ctx.fillStyle = theme.accent;
      ctx.font = '800 40px system-ui, -apple-system, sans-serif';
      ctx.fillText(`${rank.icon}  ${rank.title.toUpperCase()}`, W / 2, boxY + 95);

      ctx.fillStyle = ink;
      ctx.font = '900 156px system-ui, -apple-system, sans-serif';
      ctx.fillText(`${score}`, W / 2, boxY + 255);

      ctx.fillStyle = muted;
      ctx.font = '700 34px system-ui, -apple-system, sans-serif';
      ctx.fillText('PONTOS TOTAIS', W / 2, boxY + 312);

      const stats = [
        { label: 'MELHOR GOTA', val: `${bestAcc.toFixed(1)}%` },
        { label: 'COMBO MÁX', val: `🔥 ${maxStreak}` },
        { label: 'RODADA', val: `#${round}` }
      ];
      stats.forEach((st, idx) => {
        const sx = boxX + (boxW / 3) * (idx + 0.5);
        ctx.fillStyle = ink;
        ctx.font = '800 48px system-ui, -apple-system, sans-serif';
        ctx.fillText(st.val, sx, boxY + 440);
        ctx.fillStyle = muted;
        ctx.font = '700 24px system-ui, -apple-system, sans-serif';
        ctx.fillText(st.label, sx, boxY + 485);
      });
    }

    ctx.fillStyle = ink;
    ctx.font = '800 40px system-ui, -apple-system, sans-serif';
    ctx.fillText('Consegue chegar mais perto?', W / 2, 1690);
    ctx.fillStyle = muted;
    ctx.font = '600 32px system-ui, -apple-system, sans-serif';
    ctx.fillText('SEGURE · SOLTE · NÃO TRANSBORDE 💧', W / 2, 1755);

    return new Promise((resolve) => {
      c.toBlob(async (blob) => {
        if (!blob) {
          resolve(false);
          return;
        }
        const file = new File([blob], 'ate-a-borda-stories.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title: 'Até a Borda' });
            resolve('shared');
            return;
          } catch {
            // Fallback para download
          }
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'ate-a-borda-stories.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        resolve('downloaded');
      }, 'image/png');
    });
  };
})();
