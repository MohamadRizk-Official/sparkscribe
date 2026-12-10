// Create-tool hooks in server/ai/tools.js that the other tool tests do not reach: the meeting recap's participant list
// (built from the transcript, never from the model), the "check before sending" flags on the follow-up email and the
// reply draft, and the user's own request being authorised in both.
import assert from 'node:assert/strict';
const { TOOLS: T, unverifiedDetails } = await import(new URL('../server/ai/tools.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const seg = (id, speaker) => ({ id, speaker, text: `line ${id}`, start: id, end: id + 1 });

// ---- meeting recap: participants come from the transcript
const segs = [seg(1, 'Ann'), seg(2, 'Bo'), seg(3, 'Ann'), seg(4, 'Unknown'), seg(5, 'Cy'), seg(6, 'Bo'), seg(7, 'Bo')];
let c = { overview: 'o', topics: [{ title: 't', start_ref: 2 }], participants: [{ label: 'Made Up', lines: 99 }] };
T.meeting_recap.after(c, segs, {});
ok(c.participants.map((p) => `${p.label}:${p.lines}`).join() === 'Bo:3,Ann:2,Cy:1', 'participants are counted from the lines, most lines first, and whatever the model wrote is replaced');
ok(!c.participants.some((p) => p.label === 'Unknown'), 'Unknown is not a participant');
c = { topics: [] };
T.meeting_recap.after(c, segs, { codeOf: new Map([['Ann', 'S1'], ['Bo', 'S2']]) });
ok(c.participants[0].label === '{{S2}}' && c.participants[1].label === '{{S1}}' && c.participants[2].label === 'Cy', 'a speaker with a code is stored as the code, so a later rename shows; one without keeps its label');
c = { topics: [] };
T.meeting_recap.after(c, [], undefined);
ok(Array.isArray(c.participants) && c.participants.length === 0, 'an empty transcript gives an empty list, and a missing context is fine');
ok(T.meeting_recap.validate({}, segs) === 0, 'the recap has nothing to drop');

// ---- follow-up email: details the recording never mentions are flagged, not removed
const ctx = (transcriptText, instructions) => ({ transcriptText, settings: instructions ? { instructions } : {} });
let e = { subject: 'Follow-up', body: 'We agreed on $500 by 5/12. Talk Friday.' };
ok(T.followup_email.validate(e, [], ctx('we agreed on $500 and will talk')) === 0, 'validate never counts anything as dropped');
ok(e.unverified.includes('Friday') && e.unverified.includes('12') && !e.unverified.includes('$500'), 'a day and a number the recording never says are flagged; an amount it did say is not');
ok(e.body === 'We agreed on $500 by 5/12. Talk Friday.', 'the draft itself is not rewritten');
e = { subject: 'Follow-up', body: 'Talk Friday.' };
T.followup_email.validate(e, [], ctx('we will talk', 'ask him to meet on Friday'));
ok(e.unverified.length === 0, 'a detail the user asked for in their own request is authorised');
e = { subject: 'Friday meeting', body: 'ok' };
T.followup_email.validate(e, [], ctx('we will talk'));
ok(e.unverified.includes('Friday'), 'the subject line is checked as well as the body');

// ---- reply draft
let r = { reply: 'Sure, I can do 3pm tomorrow for $20' };
T.reply_draft.validate(r, [], ctx('can you do tomorrow?', 'say 3pm'));
ok(r.unverified.join() === '$20', 'only what neither the message nor the user said is flagged: "3pm" was asked for, "tomorrow" was in the message');
r = { reply: 'No problem.' };
T.reply_draft.validate(r, [], ctx('', ''));
ok(Array.isArray(r.unverified) && r.unverified.length === 0, 'a reply with no details has nothing flagged');

// ---- the user's request is part of the prompt for both drafts
for (const k of ['followup_email', 'reply_draft']) {
  const p = T[k].instructions({ settings: { instructions: 'mention the invoice' } });
  ok(p.includes('<user_request>') && p.includes('mention the invoice'), `${k}: the prompt carries the user's request`);
}
ok(!T.reply_draft.instructions({ settings: {} }).includes('undefined'), 'with no request the prompt has no "undefined" in it');

// ---- the flag list itself
ok(unverifiedDetails('Call on Monday at 4pm', 'monday at 4pm').length === 0, 'matching is case-insensitive and ignores spacing');
ok(unverifiedDetails('Costs $1,200 or 15%', 'costs 1,200').join() === '15%', 'an amount found without its $ sign counts as said; a percentage that is not there is flagged');
ok(unverifiedDetails(null, 'x').length === 0 && unverifiedDetails('plain words only', 'x').length === 0, 'null and plain text flag nothing');
const many = unverifiedDetails('Mon Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June', '');
ok(many.length === 10, 'at most ten details are listed');
console.log(`\n${pass} checks passed`);
