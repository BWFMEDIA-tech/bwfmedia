import type { ProcessorOptions, Track, TrackProcessor } from "livekit-client";

/**
 * Digital zoom for cameras without hardware zoom: centre-crops each frame on a
 * canvas and publishes the canvas as the outgoing camera track, so viewers see
 * the same zoom as the host. The publication and audio are never touched.
 */
export class DigitalZoomProcessor implements TrackProcessor<Track.Kind.Video> {
  name = "tunevio-digital-zoom";
  processedTrack?: MediaStreamTrack;
  zoom = 1;
  private video?: HTMLVideoElement;
  private canvas?: HTMLCanvasElement;
  private raf = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  async init(opts: ProcessorOptions<Track.Kind.Video>) {
    const settings = opts.track.getSettings();
    const video = document.createElement("video");
    video.muted = true; video.playsInline = true; video.autoplay = true;
    video.srcObject = new MediaStream([opts.track]);
    await video.play().catch(() => undefined);
    const canvas = document.createElement("canvas");
    canvas.width = settings.width ?? video.videoWidth ?? 1280;
    canvas.height = settings.height ?? video.videoHeight ?? 720;
    const ctx = canvas.getContext("2d")!;
    const draw = () => {
      const vw = video.videoWidth, vh = video.videoHeight;
      if (vw && vh) {
        if (canvas.width !== vw || canvas.height !== vh) { canvas.width = vw; canvas.height = vh; }
        const z = Math.max(1, this.zoom);
        const sw = vw / z, sh = vh / z;
        ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, vw, vh);
      }
    };
    // Interval keeps frames flowing even when the tab is backgrounded (rAF pauses).
    this.timer = setInterval(draw, 1000 / 30);
    const fps = settings.frameRate ? Math.min(30, settings.frameRate) : 30;
    this.processedTrack = canvas.captureStream(fps).getVideoTracks()[0];
    this.video = video; this.canvas = canvas;
  }

  async restart(opts: ProcessorOptions<Track.Kind.Video>) {
    await this.destroy();
    await this.init(opts);
  }

  async destroy() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    cancelAnimationFrame(this.raf);
    this.processedTrack?.stop();
    if (this.video) this.video.srcObject = null;
    this.video = undefined; this.canvas = undefined; this.processedTrack = undefined;
  }
}
