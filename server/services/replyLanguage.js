const supported = new Set(['hindi', 'hinglish', 'english']);
const names = { hindi: ['hindi', 'हिंदी', 'हिन्दी', 'devanagari', 'devnagri', 'देवनागरी'], hinglish: ['hinglish', 'हिंग्लिश'], english: ['english', 'अंग्रेजी', 'अंग्रेज़ी', 'इंग्लिश'] };
const filler = new Set('please pls plz just only same previous last answer reply response text this that it isko ise ye yeh pichla jawab ko k ke kar kr in to m me mein mai men hi do de dijiye likh likho likhkar likhke write written translate translation convert give explain say tell respond bata batao btao bataye batayen batayiye samjhao samjha bolo krdo kardo simple words language script फिर इसे यह ये पिछला जवाब उत्तर को के कर में ही दो दे दीजिए लिख लिखो लिखकर लिखिए बताओ बताएं बताइए समझाओ सिर्फ बस प्लीज भाषा लिपि'.split(' '));

function resolveReplyLanguage(question, preference = 'hindi') {
  const tokens = String(question || '').normalize('NFC').toLowerCase().match(/[\p{L}\p{M}]+/gu) || [];
  for (const [language, aliases] of Object.entries(names)) {
    const i = tokens.findIndex(token => aliases.includes(token));
    if (i < 0) continue;
    const rest = tokens.filter((_, index) => index !== i);
    const only = rest.every(token => filler.has(token));
    const before = tokens.slice(Math.max(0, i - 3), i).join(' ');
    const after = tokens.slice(i + 1, i + 5).join(' ');
    const command = only || /^(?:(?:m|me|mein|में)\s+)?(?:hi\s+)?(?:likh|likho|likhkar|likhke|do|de|batao|btao|bolo|samjhao|लिख|लिखिए|लिखो|बताओ|बताइए|दो|दीजिए)(?:\s|$)/u.test(after)
      || /(?:reply|respond|write|translate|say|explain|answer|give)(?:\s+(?:it|this|that|in|to))*$/u.test(before);
    const negated = /(?:^|\s)(?:not|dont|mat|नहीं|मत)(?:\s+(?:reply|respond|write|speak|in|to))*$/u.test(before) || /^(?:(?:m|me|mein|में)\s+)?(?:mat|नहीं|मत)(?:\s|$)/u.test(after);
    if (command && !negated) return { language, explicit: true, only };
  }
  return { language: supported.has(preference) ? preference : 'hindi', explicit: false, only: false };
}

module.exports = { resolveReplyLanguage };
