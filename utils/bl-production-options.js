const { getEditingPreset } = require('./editing-presets');

const LANGUAGES = {
  en: 'English', hinglish: 'Hinglish', hi: 'Hindi', es: 'Spanish', pt: 'Portuguese',
  fr: 'French', de: 'German', ar: 'Arabic', ja: 'Japanese', ko: 'Korean', id: 'Indonesian', it: 'Italian'
};

function languageDirective(language = 'en') {
  if (language === 'hinglish') {
    return 'Use casual Indian Hinglish in Roman script. Mix conversational Hindi with natural English and preserve English technical terms. Never use Devanagari for captions.';
  }
  return `Write all viewer-facing text in ${LANGUAGES[language] || LANGUAGES.en}.`;
}

function productionOptions(input = {}, defaults = {}) {
  const language = input.language || defaults.language || 'en';
  const editStyle = input.editStyle ?? defaults.editStyle ?? '';
  if (editStyle !== '' && editStyle !== 'auto' && !getEditingPreset(editStyle)) throw new Error('Unknown editing preset');
  const hostMode = input.hostMode || defaults.hostMode || 'off';
  const description = input.hostDescription ?? defaults.hostDescription ?? '';
  const audioPack = input.audioPack ?? defaults.audioPack ?? true;
  if (typeof description !== 'string') throw new Error('Host description must be text');
  if (typeof audioPack !== 'boolean') throw new Error('Audio pack must be enabled or disabled');
  const hostDescription = description.trim();
  if (!Object.hasOwn(LANGUAGES, language)) throw new Error('Unsupported content language');
  if (!['off', 'auto', 'saved'].includes(hostMode)) throw new Error('Invalid host mode');
  if (hostDescription.length > 600) throw new Error('Host description must be 600 characters or less');
  if (hostMode === 'saved' && !hostDescription) throw new Error('Provide a saved host description');
  return { language, hostMode, hostDescription, audioPack, editStyle };
}

module.exports = { LANGUAGES, languageDirective, productionOptions };
