/** The snow blower that clears the footer, drawn facing right. The origin is on the ground, in its middle. */
export const PLOW = {
  front: 42, // px from the middle to the blade
  blade: 21, // px of snow the blade can hold
  back: 40, // px from the middle to the rear
  chute: { x: 25, y: -43 }, // where the snow flies out
};

const YELLOW = "#f5c443";
const YELLOW_DARK = "#d99f1e";
const DARK = "#1c1b16";
const STEEL = "#e4e9ee";

/** `distance` turns the wheels; `time` (seconds) moves the scarf and the warning light. */
export function drawPlow(ctx: CanvasRenderingContext2D, distance: number, time: number) {
  const box = (x: number, y: number, w: number, h: number, r: number | number[], fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.translate(0, Math.sin(time * 22) * 0.4); // engine shake

  // Chute
  ctx.strokeStyle = YELLOW_DARK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(20, -20);
  ctx.lineTo(20, -36);
  ctx.quadraticCurveTo(20, -42, PLOW.chute.x, PLOW.chute.y);
  ctx.stroke();

  // Driver: coat, face, hat with a pompom, and a scarf blowing behind
  box(-22, -34, 16, 16, [6, 6, 0, 0], "#2f5d8a");
  ctx.strokeStyle = "#2f5d8a";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-11, -28);
  ctx.lineTo(0, -25);
  ctx.stroke();
  ctx.fillStyle = "#f1c7a3";
  ctx.beginPath();
  ctx.arc(-13, -39, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = DARK;
  ctx.beginPath();
  ctx.arc(-10, -39.5, 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(-13, -41, 6, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-13, -48, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-9, -34);
  ctx.lineTo(-17, -34);
  ctx.quadraticCurveTo(-23, -36 + Math.sin(time * 9) * 2, -28, -33 + Math.sin(time * 9 + 1) * 3);
  ctx.stroke();

  // Seat back, steering wheel
  box(-28, -31, 5, 16, 2, DARK);
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, -18);
  ctx.lineTo(0, -28);
  ctx.stroke();

  // Body, stripe, headlight, warning light
  box(-32, -20, 58, 13, [4, 6, 3, 3], YELLOW);
  box(4, -24, 20, 8, [4, 5, 0, 0], YELLOW);
  box(-32, -12, 58, 3, 0, YELLOW_DARK);
  box(22, -20, 4, 4, 1, "#fff7d6");
  box(-32, -24, 5, 4, [2, 2, 0, 0], Math.sin(time * 8) > 0 ? "#ffb02e" : "#a35a00");

  // Blade
  ctx.strokeStyle = YELLOW_DARK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(24, -9);
  ctx.lineTo(35, -9);
  ctx.stroke();
  ctx.fillStyle = STEEL;
  ctx.beginPath();
  ctx.moveTo(34, -23);
  ctx.quadraticCurveTo(29, -9, PLOW.front, 0);
  ctx.lineTo(33, 0);
  ctx.quadraticCurveTo(24, -10, 31, -23);
  ctx.closePath();
  ctx.fill();

  // Wheels
  for (const [x, radius] of [[-19, 10], [13, 8]]) {
    ctx.save();
    ctx.translate(x, -radius);
    ctx.rotate(distance / radius);
    ctx.fillStyle = DARK;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = STEEL;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = DARK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let spoke = 0; spoke < 3; spoke++) {
      const angle = (spoke * Math.PI) / 3;
      ctx.moveTo(-Math.cos(angle) * radius * 0.5, -Math.sin(angle) * radius * 0.5);
      ctx.lineTo(Math.cos(angle) * radius * 0.5, Math.sin(angle) * radius * 0.5);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
