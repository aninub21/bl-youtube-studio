const fs = require('fs/promises');
const path = require('path');
const os = require('os');
const { runFFmpeg } = require('./ffmpeg');

const BEDS = {
  warm: [130.81, 164.81, 196],
  focused: [110, 164.81, 220],
  tense: [73.42, 77.78, 110]
};

const EFFECTS = {
  chime: '0.45*sin(2*PI*880*t)*exp(-8*t)',
  whoosh: '0.42*sin(2*PI*(180*t+600*t*t))*pow(sin(PI*t/0.45),2)',
  impact: '0.55*sin(2*PI*(45*t+8*(1-exp(-14*t))))*exp(-13*t)'
};

async function prepareAudioPack(plan, duration) {
  if (!plan || !Number.isFinite(duration) || duration <= 0) return null;
  const bed = Object.hasOwn(BEDS, plan.bed) ? BEDS[plan.bed] : null;
  const cues = (Array.isArray(plan.cues) ? plan.cues : [])
    .filter(cue => cue && Object.hasOwn(EFFECTS, cue.effect) && Number.isFinite(cue.at) && cue.at >= 0 && cue.at < 1)
    .slice(0, 12);
  if (!bed && !cues.length) return null;

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bl-audio-'));
  const clean = () => fs.rm(dir, { recursive: true, force: true });
  const bedPath = bed ? path.join(dir, 'bed.wav') : null;
  const cuesPath = cues.length ? path.join(dir, 'cues.wav') : null;
  const source = (expression, seconds) => `aevalsrc=${expression}:s=44100:d=${seconds}`;
  try {
    if (bedPath) {
      const notes = bed.map(freq => `sin(2*PI*${freq}*t)`).join('+');
      await runFFmpeg(['-y', '-f', 'lavfi', '-i', source(`0.14*(${notes})*(0.62+0.38*sin(2*PI*0.5*t))`, 12),
        '-af', 'afade=t=in:d=0.2,afade=t=out:st=11.8:d=0.2', bedPath]);
    }
    if (cuesPath) {
      const args = cues.flatMap(cue => ['-f', 'lavfi', '-i', source(EFFECTS[cue.effect], 0.45)]);
      const delays = cues.map((cue, index) => `[${index}:a]adelay=${Math.round(cue.at * duration * 1000)}[s${index}]`);
      const inputs = cues.map((_, index) => `[s${index}]`).join('');
      await runFFmpeg(['-y', ...args, '-filter_complex', `${delays.join(';')};${inputs}amix=inputs=${cues.length}:normalize=0[out]`,
        '-map', '[out]', cuesPath]);
    }
    return { bedPath, cuesPath, clean };
  } catch (error) {
    await clean();
    throw error;
  }
}

module.exports = { prepareAudioPack };
