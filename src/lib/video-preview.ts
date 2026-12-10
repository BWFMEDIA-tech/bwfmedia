/** Mirror decoded frames only. Never create, play, seek, or move a media source. */
export function mirrorVideoPreview(getVideo: () => HTMLVideoElement | null, canvas: HTMLCanvasElement, onFrame: () => void) {
  const context = canvas.getContext('2d');
  if (!context) return () => {};
  let frame = 0;
  let lastDraw = -Infinity;
  let lastTime = -1;
  const draw = (now: number) => {
    const video = getVideo();
    if (!document.hidden && video && video.readyState >= 2 && video.videoWidth > 0 && now - lastDraw >= 66 && video.currentTime !== lastTime) {
      try {
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        lastTime = video.currentTime;
        lastDraw = now;
        onFrame();
      } catch { /* Retain the poster until a decoded frame is available. */ }
    }
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}