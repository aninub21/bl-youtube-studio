const test = require('node:test');
const assert = require('node:assert/strict');
const { languageDirective, productionOptions } = require('../utils/bl-production-options');
const { youtubeVideoId } = require('../utils/video-breakdown-service');

test('English is the default and Hinglish uses Roman script', () => {
  assert.match(languageDirective(), /English/);
  assert.match(languageDirective('hinglish'), /Roman/);
  assert.throws(() => productionOptions({ language: 'x' }), /language/);
});

test('saved host requires a character description', () => {
  assert.throws(() => productionOptions({ hostMode: 'saved' }), /description/);
  assert.equal(productionOptions({ hostMode: 'off', hostDescription: 'Ignored' }).hostDescription, 'Ignored');
});

test('accepts normal YouTube URLs and rejects lookalike hosts', () => {
  assert.equal(youtubeVideoId('https://youtu.be/abcdefghijk'), 'abcdefghijk');
  assert.equal(youtubeVideoId('https://www.youtube.com/shorts/abcdefghijk'), 'abcdefghijk');
  assert.throws(() => youtubeVideoId('https://youtube.com.example.org/watch?v=abcdefghijk'));
});

const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { prepareAudioPack } = require('../utils/bl-audio-pack');
const { VideoBreakdownService } = require('../utils/video-breakdown-service');
const { DailyChannelAudit } = require('../utils/daily-channel-audit');
const { AIVideoGenerator } = require('../utils/ai-video-generator');
const { runFFmpeg, getMediaDuration } = require('../utils/ffmpeg');

test('renders a generated bed and timed cue and extracts real media evidence', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bl-integration-'));
  const bed = await prepareAudioPack({ bed: 'warm', cues: [{ effect: 'chime', at: 0.5 }] }, 2);
  try {
    const silentVideo = path.join(dir, 'visual.mp4');
    const narration = path.join(dir, 'narration.wav');
    const final = path.join(dir, 'final.mp4');
    await runFFmpeg(['-y', '-f', 'lavfi', '-i', 'color=s=160x90:d=2', '-c:v', 'libx264', silentVideo]);
    await runFFmpeg(['-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', narration]);
    const generator = new AIVideoGenerator();
    await generator.addAudioToVideo(silentVideo, narration, final, {
      packBedPath: bed.bedPath, cuesPath: bed.cuesPath
    });
    assert.ok(await getMediaDuration(final) >= 1.9);
    const evidence = await new VideoBreakdownService().inspectUpload(await fs.readFile(final));
    assert.equal(evidence.width, 160);
    assert.equal(evidence.hasAudio, true);
    assert.ok(evidence.audioMeasurements.some(item => item.includes('mean_volume')));
  } finally {
    await bed.clean();
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('growth audit researches a stalled video once and preserves source evidence', async () => {
  const publishedAt = new Date().toISOString();
  const video = { publishedAt, videoId: 'example', baseline: { views: 25 }, deltas: { views: 20 } };
  const reports = [];
  let searches = 0;
  const audit = new DailyChannelAudit({
    listPerformanceSnapshots: async () => [
      { ...video, measurementWindow: '24h', metrics: { views: 30 } },
      { ...video, measurementWindow: '7d', metrics: { views: 32 } }
    ],
    getChannelProfile: async () => ({}),
    getChannelStrategy: async () => ({ contentPillars: ['AI tools'] }),
    getAllRows: async () => [],
    setSetting: async (key, value) => reports.push([key, JSON.parse(value)])
  }, {
    scanSearchDemand: async query => {
      searches++;
      assert.equal(query, 'AI tools');
      return { opportunities: [{ sourceTitle: 'Original title', sourceUrl: 'https://youtu.be/abcdefghijk',
        views: 1000, outlierMultiplier: 2, velocityViewsPerDay: 100 }] };
    }
  }, { isAvailable: () => true, generateText: async () => 'Test a narrower topic.' });
  const [first, second] = await Promise.all([audit.run(), audit.run()]);
  assert.equal(first, second);
  assert.equal(searches, 1);
  assert.equal(reports.length, 1);
  assert.match(first.underperformers[0].reason, /day one to day seven/);
  assert.equal(first.research[0].url, 'https://youtu.be/abcdefghijk');
});

const sharp = require('sharp');
const { EDITING_PRESETS, getEditingPreset, resolveEditingPreset } = require('../utils/editing-presets');
const { getEditingTimeline, buildMotionGraphics } = require('../utils/editing-motion-graphics');
const { YouTubeAutomationAgent } = require('../index');

test('editing choices are validated and retained in recipe-backed job input', () => {
  const agent = new YouTubeAutomationAgent();
  assert.equal(EDITING_PRESETS.length, 12);
  assert.equal(resolveEditingPreset('auto', 'Masala toast recipe').id, 'food');
  assert.equal(productionOptions({}, { editStyle: 'documentary' }).editStyle, 'documentary');
  assert.equal(agent.validateGenerateRequestBody({ editStyle: 'unknown' }).valid, false);
  const input = agent.validateGenerateRequestBody({ editStyle: 'tech', recipeId: 'github-repo-explainer' });
  assert.equal(input.valid, true);
  assert.equal(input.value.strategyContext.editStyle, 'tech');
});

test('preset renders motion graphics and generated captions into a hybrid MP4', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bl-preset-'));
  const script = {
    title: 'Motion {example}',
    hook: { text: 'Yeh hai motion example' },
    mainContent: { sections: [{ title: 'Second scene', content: ['Yeh hai second scene'] }] },
    metadata: { strategy: { production: { editStyle: 'tech', audioPack: false } } }
  };
  try {
    const timeline = getEditingTimeline(script);
    const design = buildMotionGraphics(getEditingPreset('tech'), timeline, 4);
    assert.match(design, /\\move/);
    assert.match(design, /Second scene/);
    assert.doesNotMatch(design, /\{example\}/);
    const clip = path.join(dir, 'visual.mp4');
    const audio = path.join(dir, 'speech.wav');
    const output = path.join(dir, 'edited.mp4');
    await runFFmpeg(['-y', '-f', 'lavfi', '-i', 'color=black:s=320x180:d=4', '-c:v', 'libx264', clip]);
    await runFFmpeg(['-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4', audio]);
    const generator = new AIVideoGenerator();
    generator.mediaGeneration = { generateClips: async () => ({
      clips: [{ path: clip, duration: 4, index: 0 }], settings: { mode: 'test' }
    }) };
    assert.equal(await generator.generateVideo(script, [], audio, output, { productionId: 'preset', estimatedDuration: 4 }), output);
    assert.ok(await getMediaDuration(output) >= 3.9);
    const frame = path.join(dir, 'frame.png');
    await runFFmpeg(['-y', '-ss', '0.8', '-i', output, '-frames:v', '1', frame]);
    const still = sharp(frame);
    const { width, height } = await still.metadata();
    const { data } = await still.extract({ left: Math.floor(width * 0.06), top: Math.floor(height * 0.06), width: 1, height: 1 })
      .raw().toBuffer({ resolveWithObject: true });
    assert.ok(data[2] > 30, `Expected the blue title banner, saw ${Array.from(data)}`);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
