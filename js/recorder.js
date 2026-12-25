// Gravador de replay em vídeo do Canvas (ideal para TikTok / Reels / Shorts)
(() => {
  const AB = (window.AteABorda = window.AteABorda || {});

  class ReplayRecorder {
    constructor(canvas) {
      this.canvas = canvas;
      this.recorder = null;
      this.chunks = [];
      this.recording = false;
      this.lastBlobUrl = null;
      this.lastExt = 'webm';
      this.onStateChange = null;
    }

    isSupported() {
      return typeof MediaRecorder !== 'undefined' && typeof this.canvas.captureStream === 'function';
    }

    toggle() {
      if (this.recording) this.stop();
      else this.start();
    }

    start() {
      if (!this.isSupported() || this.recording) return false;
      try {
        const stream = this.canvas.captureStream(60);
        const mimeTypes = [
          'video/webm;codecs=vp9',
          'video/webm;codecs=vp8',
          'video/webm',
          'video/mp4'
        ];
        let chosen = '';
        for (const m of mimeTypes) {
          if (MediaRecorder.isTypeSupported(m)) {
            chosen = m;
            break;
          }
        }
        this.chunks = [];
        this.recorder = new MediaRecorder(stream, chosen ? { mimeType: chosen, videoBitsPerSecond: 4500000 } : undefined);
        this.lastExt = chosen.includes('mp4') ? 'mp4' : 'webm';

        this.recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) this.chunks.push(e.data);
        };

        this.recorder.onstop = () => {
          if (this.lastBlobUrl) URL.revokeObjectURL(this.lastBlobUrl);
          if (this.chunks.length > 0) {
            const blob = new Blob(this.chunks, { type: chosen || 'video/webm' });
            this.lastBlobUrl = URL.createObjectURL(blob);
          }
          this.recording = false;
          this.onStateChange?.({ recording: false, hasClip: Boolean(this.lastBlobUrl) });
        };

        this.recorder.start(200);
        this.recording = true;
        this.onStateChange?.({ recording: true, hasClip: Boolean(this.lastBlobUrl) });
        return true;
      } catch {
        this.recording = false;
        this.onStateChange?.({ recording: false, hasClip: false });
        return false;
      }
    }

    stop() {
      if (!this.recording || !this.recorder) return;
      try {
        this.recorder.stop();
      } catch {
        this.recording = false;
        this.onStateChange?.({ recording: false, hasClip: Boolean(this.lastBlobUrl) });
      }
    }

    downloadLastClip() {
      if (!this.lastBlobUrl) return false;
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      a.href = this.lastBlobUrl;
      a.download = `ate-a-borda-replay-${stamp}.${this.lastExt}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return true;
    }
  }

  AB.ReplayRecorder = ReplayRecorder;
})();
