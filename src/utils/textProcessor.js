/**
 * textProcessor.js
 * Shared text preprocessing: tokenize, normalize, remove stop words, stem.
 * Zero external dependencies — includes a Porter Stemmer implementation.
 */

// ─── Stop Words (English, ~175 words) ────────────────────────────────────────
const STOP_WORDS = new Set([
  'a','about','above','after','again','against','all','am','an','and','any','are',
  "aren't",'as','at','be','because','been','before','being','below','between','both',
  'but','by','can','cannot',"can't",'could',"couldn't",'did',"didn't",'do','does',
  "doesn't",'doing',"don't",'down','during','each','few','for','from','further','get',
  'got','had',"hadn't",'has',"hasn't",'have',"haven't",'having','he',"he'd","he'll",
  "he's",'her','here',"here's",'hers','herself','him','himself','his','how',"how's",
  'i',"i'd","i'll","i'm","i've",'if','in','into','is',"isn't",'it',"it's",'its',
  'itself',"let's",'me','more','most',"mustn't",'my','myself','no','nor','not','of',
  'off','on','once','only','or','other','ought','our','ours','ourselves','out','over',
  'own','same',"shan't",'she',"she'd","she'll","she's",'should',"shouldn't",'so',
  'some','such','than','that',"that's",'the','their','theirs','them','themselves',
  'then','there',"there's",'these','they',"they'd","they'll","they're","they've",
  'this','those','through','to','too','under','until','up','very','was',"wasn't",'we',
  "we'd","we'll","we're","we've",'were',"weren't",'what',"what's",'when',"when's",
  'where',"where's",'which','while','who',"who's",'whom','why',"why's",'will','with',
  "won't",'would',"wouldn't",'you',"you'd","you'll","you're","you've",'your','yours',
  'yourself','yourselves','also','just','like','one','will','use','used','using',
  'new','may','well','way','many','much','make','even','back','still','since','made',
  'find','here','thing','things','give','every','need','most','us'
]);

// ─── Porter Stemmer ──────────────────────────────────────────────────────────
function porterStem(word) {
  if (word.length < 3) return word;

  // Helper: measure — number of VC sequences
  function measure(str) {
    const matches = str.replace(/^[^aeiou]+/, '').replace(/[^aeiou]+$/, '').match(/[aeiou]+[^aeiou]+/g);
    return matches ? matches.length : 0;
  }

  const vowel = '[aeiou]';
  const consonant = '[^aeiou]';

  function hasVowel(str) { return new RegExp(vowel).test(str); }
  function endsWith(str, suffix) { return str.endsWith(suffix); }
  function endsWithDouble(str) { return str.length >= 2 && str[str.length - 1] === str[str.length - 2]; }
  function endsWithCVC(str) {
    if (str.length < 3) return false;
    const c1 = str[str.length - 3], v = str[str.length - 2], c2 = str[str.length - 1];
    return !/[aeiou]/.test(c1) && /[aeiou]/.test(v) && !/[aeiou]/.test(c2) && !/[wxy]/.test(c2);
  }

  let stem = word.toLowerCase();

  // Step 1a
  if (endsWith(stem, 'sses')) stem = stem.slice(0, -2);
  else if (endsWith(stem, 'ies')) stem = stem.slice(0, -2);
  else if (!endsWith(stem, 'ss') && endsWith(stem, 's')) stem = stem.slice(0, -1);

  // Step 1b
  let step1bFlag = false;
  if (endsWith(stem, 'eed')) {
    const base = stem.slice(0, -3);
    if (measure(base) > 0) stem = stem.slice(0, -1);
  } else if (endsWith(stem, 'ed') && hasVowel(stem.slice(0, -2))) {
    stem = stem.slice(0, -2);
    step1bFlag = true;
  } else if (endsWith(stem, 'ing') && hasVowel(stem.slice(0, -3))) {
    stem = stem.slice(0, -3);
    step1bFlag = true;
  }

  if (step1bFlag) {
    if (endsWith(stem, 'at') || endsWith(stem, 'bl') || endsWith(stem, 'iz')) {
      stem += 'e';
    } else if (endsWithDouble(stem) && !/[lsz]/.test(stem[stem.length - 1])) {
      stem = stem.slice(0, -1);
    } else if (measure(stem) === 1 && endsWithCVC(stem)) {
      stem += 'e';
    }
  }

  // Step 1c
  if (endsWith(stem, 'y') && hasVowel(stem.slice(0, -1))) {
    stem = stem.slice(0, -1) + 'i';
  }

  // Step 2
  const step2map = {
    ational: 'ate', tional: 'tion', enci: 'ence', anci: 'ance',
    izer: 'ize', abli: 'able', alli: 'al', entli: 'ent', eli: 'e',
    ousli: 'ous', ization: 'ize', ation: 'ate', ator: 'ate',
    alism: 'al', iveness: 'ive', fulness: 'ful', ousness: 'ous',
    aliti: 'al', iviti: 'ive', biliti: 'ble'
  };
  for (const [suffix, replacement] of Object.entries(step2map)) {
    if (endsWith(stem, suffix)) {
      const base = stem.slice(0, -suffix.length);
      if (measure(base) > 0) stem = base + replacement;
      break;
    }
  }

  // Step 3
  const step3map = {
    icate: 'ic', ative: '', alize: 'al', iciti: 'ic', ical: 'ic', ful: '', ness: ''
  };
  for (const [suffix, replacement] of Object.entries(step3map)) {
    if (endsWith(stem, suffix)) {
      const base = stem.slice(0, -suffix.length);
      if (measure(base) > 0) stem = base + replacement;
      break;
    }
  }

  // Step 4
  const step4suffixes = [
    'al', 'ance', 'ence', 'er', 'ic', 'able', 'ible', 'ant', 'ement',
    'ment', 'ent', 'ion', 'ou', 'ism', 'ate', 'iti', 'ous', 'ive', 'ize'
  ];
  for (const suffix of step4suffixes) {
    if (endsWith(stem, suffix)) {
      const base = stem.slice(0, -suffix.length);
      if (suffix === 'ion') {
        if (measure(base) > 1 && (endsWith(base, 's') || endsWith(base, 't'))) {
          stem = base;
        }
      } else if (measure(base) > 1) {
        stem = base;
      }
      break;
    }
  }

  // Step 5a
  if (endsWith(stem, 'e')) {
    const base = stem.slice(0, -1);
    if (measure(base) > 1 || (measure(base) === 1 && !endsWithCVC(base))) {
      stem = base;
    }
  }

  // Step 5b
  if (measure(stem) > 1 && endsWithDouble(stem) && endsWith(stem, 'l')) {
    stem = stem.slice(0, -1);
  }

  return stem;
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Tokenize raw text into an array of normalized terms.
 * Pipeline: lowercase → strip HTML → strip punctuation → split → filter short → remove stop words → stem
 */
function tokenize(text) {
  if (!text || typeof text !== 'string') return [];

  return text
    .toLowerCase()
    .replace(/<[^>]*>/g, ' ')                  // strip HTML tags
    .replace(/[^a-z0-9\s]/g, ' ')              // strip punctuation
    .split(/\s+/)                               // split on whitespace
    .filter(t => t.length > 1)                  // remove single chars
    .filter(t => !STOP_WORDS.has(t))            // remove stop words
    .map(t => porterStem(t));                   // stem
}

/**
 * Extract raw words (no stemming, no stop-word removal) for snippet generation.
 */
function tokenizeRaw(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .replace(/<[^>]*>/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 1);
}

/**
 * Normalize a single term for index lookup.
 */
function normalizeTerm(term) {
  const cleaned = term.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (cleaned.length < 2 || STOP_WORDS.has(cleaned)) return null;
  return porterStem(cleaned);
}

module.exports = {
  tokenize,
  tokenizeRaw,
  normalizeTerm,
  porterStem,
  STOP_WORDS
};
