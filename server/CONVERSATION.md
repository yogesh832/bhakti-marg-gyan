# Everyday-language questions

The assistant is a friendly intermediary explaining available teachings, not
Maharaj Ji or a saint. `POST /api/ask` accepts the original message and history.

1. Anchored greetings, thanks, identity and help messages return a conversational
   reply with no search, model call or fabricated sources. A greeting followed by
   a real concern still goes through retrieval.
2. The existing bounded model call rewrites casual Hindi, Hinglish, English and
   mixed-script messages as a Hindi search question. It preserves negations,
   relationships and conditions. The original message remains the answer prompt.
3. Human-reviewed aliases connect everyday concerns to vocabulary verified in the
   actual transcript corpus. Frequency counts do not by themselves infer meaning.
   Examples: breakup → मोह/आसक्ति/वियोग; overthinking → चिंता/चिंतन/विचार;
   reels → मोबाइल/फोन. Phone addiction never expands to alcohol addiction.
4. Indexed lexical and concept search produce a bounded candidate set, then
   phrase/concept ranking selects the passages and their real continuation.
5. Only cited passages are published as teaching references. Unsupported answers
   remain honest requests for more context. Existing follow-up context is retained.

New visitors default to Hindi in Devanagari. The three reply modes are Hindi,
Roman-script Hinglish and English; explicit saved preferences are preserved.
Explicit commands such as "hindi m likh k do" override the selected preference
and reuse the previous answer's sources without a new search or classifier call.
The response includes the resolved `language` so the UI remembers the switch. This is a
spiritual transcript assistant with normal conversation, not an unrestricted
general-knowledge chatbot or a medical diagnosis system.

Corpus profile: `config/transcriptVocabulary.json`, generated from all 113,380
indexed chunks across 1,422 videos (76,455 distinct Hindi terms at generation).
Only aggregate word counts are stored; no transcript backups or Mongo writes.
Rebuild after bulk ingestion with `node scripts/buildConversationVocabulary.js`.
Aliases are maintained separately in `config/conversationIntents.js`.

Checks:
`node --test tests/conversationUnderstanding.test.js tests/semanticRewrite.test.js tests/chatFollowUp.test.js tests/responseSpeed.test.js tests/hindiSearchQuery.test.js tests/sourceAttribution.test.js`

`node scripts/evaluateConversation.js --live` explicitly makes provider requests.
Use the metadata-only report in `seed-progress/conversation-evaluation.json` to
review source coverage and timing. Respect provider rate limits and billing
failures; unit tests do not require live provider keys.
