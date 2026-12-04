/* =========================================================
   compress-videos.cjs — makes the café's reels light enough for phones.

   Usage (from the REA folder):   node tools/compress-videos.cjs
   Needs ffmpeg (installed with: winget install Gyan.FFmpeg).

   Reads:  momoto-media-originales/<original>.mp4
   Writes: momoto-cafe/assets/video/<name>.mp4

   What each setting does:
   -an                 remove audio: the site always plays videos muted
   -r 30               60 → 30 frames per second (half the frames, still smooth)
   -t <seconds>        cut the end (e.g. the logo card) so the loop is clean
   libx264 -crf 28     H.264 plays on every phone, iPhone included;
                       CRF = quality (18 = near-lossless, 28 = light, 32 = blurry)
   -preset slow        spends more time compressing → smaller file, same quality
   -pix_fmt yuv420p    the colour format every browser can decode
   -movflags +faststart  puts the index at the start, so playback begins
                         before the whole file has downloaded
   ========================================================= */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "momoto-media-originales");
const OUT = path.join(ROOT, "momoto-cafe", "assets", "video");

// [original file, name on the site, seconds to keep (null = all), poster frame time]
const VIDEOS = [
  ["Promvid2.mp4", "hero", null, 29],
  ["coffepreparation.mp4", "espresso", 30, 5],
  ["momotovid2.mp4", "matcha", null, 12],
  ["momotovid1.mp4", "cocina", null, 5.5],
  ["Promvid4.mp4", "detalles", 27, 14],   // AeroPress; ends before the logo card
];

function findFfmpeg() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  const winget = path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Packages");
  if (fs.existsSync(winget)) {
    for (const dir of fs.readdirSync(winget).filter(d => d.startsWith("Gyan.FFmpeg"))) {
      for (const build of fs.readdirSync(path.join(winget, dir))) {
        const exe = path.join(winget, dir, build, "bin", "ffmpeg.exe");
        if (fs.existsSync(exe)) return exe;
      }
    }
  }
  return "ffmpeg"; // hope it is on PATH
}

function compressVideos({ crf = 28 } = {}) {
  const ffmpeg = findFfmpeg();
  fs.mkdirSync(OUT, { recursive: true });
  const log = [];
  for (const [file, name, seconds] of VIDEOS) {
    const input = path.join(SRC, file);
    const output = path.join(OUT, `${name}.mp4`);
    const before = fs.statSync(input).size;
    execFileSync(ffmpeg, [
      "-y", "-hide_banner", "-loglevel", "error",
      "-i", input,
      ...(seconds ? ["-t", String(seconds)] : []),
      "-an", "-r", "30",
      "-c:v", "libx264", "-crf", String(crf), "-preset", "slow",
      "-profile:v", "high", "-pix_fmt", "yuv420p",
      "-movflags", "+faststart",
      output,
    ]);
    const after = fs.statSync(output).size;
    log.push(`video/${name}.mp4  ${(before / 1048576).toFixed(1)} MB → ${(after / 1048576).toFixed(1)} MB`);
  }
  return log;
}

module.exports = { VIDEOS, compressVideos };

if (require.main === module) {
  console.log(compressVideos().join("\n"));
}
