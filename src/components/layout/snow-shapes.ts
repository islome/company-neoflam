/** A six-armed crystal, drawn once and reused for every flake. */
export function drawCrystal(color: string) {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let arm = 0; arm < 6; arm++) {
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -28);
    ctx.moveTo(-8, -25);
    ctx.lineTo(0, -17);
    ctx.lineTo(8, -25);
    ctx.rotate(Math.PI / 3);
  }
  ctx.stroke();
  return canvas;
}

/** A plain round flake, for depth between the crystals. */
export function drawDot(color: string) {
  const size = 32;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 4, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}
