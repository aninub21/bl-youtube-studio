const fs = require('fs/promises');
const path = require('path');
const os = require('os');
const { writeCaptionArtifacts } = require('./kinetic-captions-service');

function assTime(seconds) {
  const value = Math.floor(seconds * 100);
  return [Math.floor(value / 360000), Math.floor(value / 6000) % 60, Math.floor(value / 100) % 60]
    .map((part, i) => i ? String(part).padStart(2, '0') : String(part)).join(':')
    + '.' + String(value % 100).padStart(2, '0');
}

function safeAssText(value) {
  return Array.from(String(value || '').replace(/[{}\\]/g, ' ').replace(/\s+/g, ' ').trim())
    .slice(0, 72).join('');
}

function bgr(hex) {
  return hex.slice(1).match(/../g).reverse().join('').toUpperCase();
}

function sceneText(section) {
  if (Array.isArray(section?.content)) return section.content.filter(line => typeof line === 'string').join(' ');
  if (section?.items || section?.steps) {
    return (section.items || section.steps).map(item => [item.title, item.description].filter(Boolean).join('. ')).join(' ');
  }
  return section?.content || '';
}

function getEditingTimeline(script) {
  const intro = script.introduction || {};
  const close = script.conclusion || {};
  const cta = script.callToAction || {};
  const sections = script.mainContent?.sections || [];
  return [
    { title: script.title, text: [script.hook?.text, intro.greeting, intro.topicIntro, intro.valueProposition, intro.credibility].filter(Boolean).join(' ') },
    ...sections.map(section => ({ title: section.title, treatment: section.treatment, text: [section.title, sceneText(section)].filter(Boolean).join('. ') })),
    { text: [...(close.recap || []), close.finalThought, cta.subscribe, cta.like, cta.comment].filter(Boolean).join(' ') }
  ].map(scene => ({ ...scene, duration: Math.max(1, String(scene.text).trim().split(/\s+/).length) }));
}

function buildMotionGraphics(preset, timeline, duration) {
  const header = [
    '[Script Info]', 'ScriptType: v4.00+', 'PlayResX: 1280', 'PlayResY: 720', 'WrapStyle: 0',
    'ScaledBorderAndShadow: yes', '', '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    'Style: Heading,DejaVu Sans,35,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00202020,-1,0,0,0,100,100,0,0,1,0,0,7,44,44,40,1',
    '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text'
  ];
  const total = timeline.reduce((sum, scene) => sum + scene.duration, 0);
  let start = 0;
  const events = [];
  const investigative = preset.id === 'investigative';
  const cards = { timeline: 'TIMELINE', evidence: 'EVIDENCE', reconstruction: 'ILLUSTRATIVE RECONSTRUCTION', context: 'CONTEXT' };
  if (investigative) {
    events.push(`Dialogue: 4,0:00:00.00,${assTime(duration)},Heading,,0,0,0,,` +
      String.raw`{\an9\pos(1240,38)\fs14\bord2\shad1}ILLUSTRATIVE VISUALS`);
  }
  const xOffset = preset.transition.endsWith('right') ? 105 : preset.transition.endsWith('left') ? -105 : 0;
  const yOffset = preset.transition.endsWith('down') ? -36 : preset.transition.endsWith('up') ? 36 : 0;
  for (const [index, scene] of timeline.entries()) {
    const seconds = duration * scene.duration / total;
    const title = safeAssText(scene.title);
    const end = Math.min(duration, start + Math.min(index === 0 ? 5 : 3.5, seconds));
    if (title && end - start > 0.6) {
      const line = `Dialogue: 0,${assTime(start)},${assTime(end)},Heading,,0,0,0,,`;
      const graphic = (layer, x, y, color, drawing) => line.replace('Dialogue: 0', `Dialogue: ${layer}`) +
        String.raw`{\an7\move(${x + xOffset},${y + yOffset},${x},${y},0,320)\fad(130,220)\1c&H${bgr(color)}&\p1}${drawing}{\p0}`;
      events.push(graphic(0, 42, 34, preset.background, 'm 0 0 l 780 0 780 92 0 92'));
      events.push(graphic(1, 42, 34, preset.accent, 'm 0 0 l 8 0 8 92 0 92'));
      if (investigative) {
        const kind = Object.hasOwn(cards, scene.treatment) ? cards[scene.treatment] : 'CASE FILE';
        events.push(line.replace('Dialogue: 0', 'Dialogue: 3') +
          String.raw`{\pos(68,92)\fs18\fad(130,220)\1c&H${bgr(preset.accent)}&}${kind}`);
      }
      events.push(line.replace('Dialogue: 0', 'Dialogue: 2') +
        String.raw`{\move(${68 + xOffset},${49 + yOffset},68,49,0,320)\fad(130,220)}${title}`);
    }
    start += seconds;
  }
  return [...header, ...events].join('\n') + '\n';
}

async function prepareEditingGraphics(preset, script, duration) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'bl-editing-'));
  const clean = () => fs.rm(directory, { recursive: true, force: true });
  try {
    const timeline = getEditingTimeline(script);
    const motionPath = path.join(directory, 'motion.ass');
    await fs.writeFile(motionPath, buildMotionGraphics(preset, timeline, duration));
    const captions = await writeCaptionArtifacts(timeline, duration, path.join(directory, 'captions'), {
      styleId: preset.caption, width: 1920, height: 1080
    });
    return { motionPath, captionsPath: captions.burnPath, clean };
  } catch (error) {
    await clean();
    throw error;
  }
}

module.exports = { buildMotionGraphics, getEditingTimeline, prepareEditingGraphics };
