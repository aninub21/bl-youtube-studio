const EDITING_PRESETS = [
  ['tech', 'Tech & AI', 'Interface walkthrough', 'From prompt to first result', '00 / WORKFLOW', '#72e6ff', '#132740', 'slideleft', 0.3, 'karaoke-bold', 'focused', 'Use interface details, tight inserts and clearly labeled step changes.'],
  ['education', 'Education', 'Visual explainer', 'Why habits are hard to break', '01 / KEY IDEA', '#ffe882', '#342941', 'fade', 0.45, 'clean-bottom', 'warm', 'Use clean diagrams, focused examples and chapter cards.'],
  ['finance', 'Finance & Business', 'Market briefing', 'Where the monthly budget goes', '01 / BREAKDOWN', '#82f5bc', '#153a32', 'wipeleft', 0.4, 'clean-bottom', 'focused', 'Use legible comparisons and restrained callouts. Chart only sourced numbers.'],
  ['documentary', 'History & Documentary', 'Archive story', 'The city beneath the city', 'CHAPTER ONE', '#f5c184', '#38291e', 'dissolve', 0.65, 'clean-bottom', 'tense', 'Use slow archival pans, contextual dates and chapter markers.'],
  ['investigative', 'Indian History & True Crime', 'Investigative documentary', 'The artefact that crossed three borders', 'CASE FILE', '#ebba77', '#31241d', 'dissolve', 0.65, 'clean-bottom', 'tense', 'Use cinematic period reconstructions, evidence close-ups, geography context and dated chapters. Keep camera movement slow and deliberate.'],
  ['science', 'Science & Space', 'Discovery film', 'Inside a solar storm', '01 / DISCOVERY', '#d0b0ff', '#252e52', 'smoothleft', 0.55, 'clean-bottom', 'focused', 'Use labeled diagrams and a clear sense of scale.'],
  ['gaming', 'Gaming & Esports', 'Highlight reel', 'One round to turn it around', 'HIGHLIGHT', '#d7ff63', '#243729', 'slideup', 0.2, 'kinetic-pop', 'tense', 'Lead with action, cut on changes, and emphasize pivots with short cues.'],
  ['lifestyle', 'Lifestyle & Vlogs', 'Day-in-the-life journal', 'A slower morning routine', 'MORNING', '#ffd29d', '#4b332b', 'fade', 0.6, 'clean-bottom', 'warm', 'Use warm frames, gentle reveals and unobtrusive captions.'],
  ['food', 'Food & Cooking', 'Recipe steps', 'Crispy masala toast', 'STEP ONE', '#ff9e79', '#4d2820', 'slideright', 0.32, 'karaoke-bold', 'warm', 'Use ingredient inserts and chapter cards for recipe steps.'],
  ['travel', 'Travel & Culture', 'Destination journal', 'One day in Old Delhi', 'FIRST STOP', '#82eddf', '#173d42', 'smoothright', 0.6, 'clean-bottom', 'warm', 'Use establishing shots, location labels and slower travel transitions.'],
  ['fitness', 'Fitness & Sports', 'Training breakdown', 'Build a better warm-up', 'SET ONE', '#edd56d', '#2e3028', 'wipeup', 0.26, 'karaoke-bold', 'focused', 'Use movement breakdowns, clean exercise labels and clear sequence changes.'],
  ['commerce', 'Product Reviews', 'Side-by-side review', 'Which desk mic fits your setup?', 'FIRST TEST', '#fdb4e7', '#482d4d', 'wiperight', 0.4, 'clean-bottom', 'focused', 'Use comparable product shots and clear test labels.'],
  ['comedy', 'Comedy & Storytime', 'Punchline cut', 'My worst audition story', 'THE SETUP', '#ff8b98', '#4c283b', 'slidedown', 0.22, 'kinetic-pop', 'none', 'Use brisk cuts, reaction beats, and silence before punchlines when useful.']
].map(([id, niche, name, example, exampleLabel, accent, background, transition, fade, caption, bed, direction]) =>
  ({ id, niche, name, example, exampleLabel, accent, background, transition, fade, caption, bed, direction }));

const NICHE_SIGNALS = {
  investigative: /\b(heist|true crime|smuggling|artefact theft|artifact theft|murder investigation|cold case)\b/i,
  tech: /\b(ai|tech|software|automation|app|coding|developer)\b/i,
  finance: /\b(finance|business|budget|market|investing|stocks|money)\b/i,
  documentary: /\b(history|historical|archive|documentary|ancient)\b/i,
  science: /\b(science|space|planet|physics|research)\b/i,
  gaming: /\b(gaming|esports|gameplay|fortnite|minecraft)\b/i,
  lifestyle: /\b(lifestyle|vlog|routine|home)\b/i,
  food: /\b(recipe|food|cook|cooking|kitchen)\b/i,
  travel: /\b(travel|destination|tour|culture)\b/i,
  fitness: /\b(fitness|workout|sports|exercise|training)\b/i,
  commerce: /\b(product review|comparison|vs\.?|unboxing)\b/i,
  comedy: /\b(comedy|storytime|funny|sketch)\b/i
};

function getEditingPreset(id) {
  return EDITING_PRESETS.find(preset => preset.id === id) || null;
}

function resolveEditingPreset(id, context = '') {
  if (id !== 'auto') return getEditingPreset(id);
  const match = Object.entries(NICHE_SIGNALS).find(([, pattern]) => pattern.test(context));
  return getEditingPreset(match?.[0] || 'education');
}

module.exports = { EDITING_PRESETS, getEditingPreset, resolveEditingPreset };
