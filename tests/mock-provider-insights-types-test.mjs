// The mock AI provider (server/ai/mock.js) for "insights:<type>" tasks: one task per recording type (meeting, lecture, interview,
// podcast, voice message). Each returns the sections that type is written with, built from the lines of the recording, and every
// one plants a made-up item (a task, decision, quote or line number) so the grounding checks have something to reject on every run.
import assert from 'node:assert/strict';
const { mockProvider } = await import(new URL('../server/ai/mock.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const text = [
  '[1] 0:05 Alice: We agreed on Friday to ship the new release.',
  '[2] 0:20 Bob: I will send the notes tomorrow.',
  '[3] 0:40 Alice: Is the exam test next week?',
  '[4] 1:00 Bob: Yes, remember the exam covers the first four chapters.',
  '[5] 1:30 Alice: Entropy means the amount of disorder in a system.',
].join('\n');
const p = mockProvider();
const run = async (type) => (await p.complete({ task: `insights:${type}`, messages: [{ role: 'user', content: text }] })).json;
const said = (s) => text.includes(s);
const BOGUS = 99999;

// ---- a meeting
const meeting = await run('meeting');
ok(['action_items', 'decisions', 'suggestions', 'priorities', 'concerns', 'important_dates', 'open_questions', 'follow_ups'].every((k) => Array.isArray(meeting[k])), 'meeting: every section is a list');
ok(meeting.action_items.at(-1).task === 'Invented task (mock)' && meeting.action_items.at(-1).refs[0] === BOGUS, 'meeting: the last action item is invented and cites a line that does not exist');
ok(meeting.decisions.some((d) => d.text === 'Invented decision (mock)' && !said(d.evidence)), 'meeting: a decision is planted whose evidence nobody said');
ok(meeting.decisions.some((d) => d.refs[0] === 1 && said(d.evidence)), 'meeting: the real decision ("we agreed … ship") is taken from line 1, with evidence from it');
ok(meeting.open_questions.length === 1 && meeting.open_questions[0].refs[0] === 3, 'meeting: the one line ending in a question mark is the open question');
ok(meeting.important_dates.some((d) => /friday|tomorrow|next week/i.test(d.when)), 'meeting: dates are read from the words that name them');

// ---- a lecture
const lecture = await run('lecture');
ok(Array.isArray(lecture.key_concepts) && lecture.key_concepts.length === 0, 'lecture: the key concepts are left to the later steps');
ok(lecture.definitions.length === 1 && lecture.definitions[0].refs[0] === 5 && lecture.definitions[0].term === 'Entropy means', 'lecture: a line with "means" is a definition; the term is its first two words');
ok(lecture.important_topics.length === 3 && lecture.important_topics.every((t) => t.refs.length === 1), 'lecture: the topics are the first three lines, each citing its own line');
ok(lecture.exam_points.every((e) => e.refs.length >= 1) && lecture.exam_points.some((e) => e.refs[0] === 4), 'lecture: exam points come from lines that mention the exam');

// ---- an interview
const interview = await run('interview');
ok(interview.questions.length === 1 && interview.questions[0].asked_by === 'Alice' && interview.questions[0].answered_by === 'Bob', 'interview: the question is paired with the next line as its answer, and both speakers are named');
ok(interview.questions[0].refs.join() === '3,4' && said(interview.questions[0].answer), 'interview: it cites both lines, and the answer is what was said');
ok(interview.notable_quotes.length === 3 && !said(interview.notable_quotes[2].quote), 'interview: two real quotes and one nobody said');
ok(Array.isArray(interview.major_topics) && Array.isArray(interview.key_takeaways), 'interview: major topics and takeaways are lists');

// ---- a podcast and a voice message
const podcast = await run('podcast');
ok(Object.keys(podcast).sort().join() === 'key_takeaways,main_topics,notable_quotes', 'podcast: topics, takeaways and quotes, nothing else');
ok(podcast.notable_quotes.at(-1).quote === 'A sentence nobody ever said in this recording', 'podcast: the planted quote is last');
const voice = await run('voice_message');
ok(Object.keys(voice).sort().join() === 'dates_times,important_information,requested_actions', 'voice message: information, requested actions and dates, nothing else');
ok(voice.important_information.length === 3 && voice.requested_actions.length === 1 && voice.requested_actions[0].refs[0] === 2, 'voice message: three points, and the one request ("I will send the notes") from line 2');

// ---- an unknown type falls back to the common sections
const other = await run('webinar');
ok(Array.isArray(other.action_items) && Array.isArray(other.decisions) && !('questions' in other), 'an unknown type gets the common sections only');

console.log(`\n${pass} checks passed`);
