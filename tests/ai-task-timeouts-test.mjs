// How long each AI task may take (server/ai/provider.js TASKS, server/ai/anthropic.js, vercel.json): every task has a model setting, an effort and a
// token ceiling; a task with no timeout of its own gets the 55 s default, which is inside the 60 s limit of Ask and Insights; a longer timeout
// belongs only to tasks that run in the 300 s functions and leaves the function time to answer; a check is shorter than the writing it checks;
// and a timeout given to complete() reaches the request. (stream() does not pass one on: docs/FOUND-ISSUES.md #15.) The task list is read from the source file, so a new task is checked too.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const root = new URL('../', import.meta.url);
const src = readFileSync(new URL('server/ai/provider.js', root), 'utf8');
const cfg = JSON.parse(readFileSync(new URL('vercel.json', root), 'utf8'));
const { taskConfig } = await import(new URL('server/ai/provider.js', root).href);
const { anthropicProvider } = await import(new URL('server/ai/anthropic.js', root).href);

const block = src.slice(src.indexOf('const TASKS = {'), src.indexOf('\n};', src.indexOf('const TASKS = {')));
const tasks = [...block.matchAll(/^\s*(?:'([a-z_:]+)'|([a-z_]+)):\s*\{\s*env:\s*'([A-Z_]+)',\s*effort:\s*'([a-z]+)',\s*maxTokens:\s*([\d_]+)(?:,\s*timeoutMs:\s*([\d_]+))?/gm)]
  .map((m) => ({ name: m[1] || m[2], env: m[3], effort: m[4], maxTokens: +m[5].replace(/_/g, ''), timeoutMs: m[6] ? +m[6].replace(/_/g, '') : null }));
ok(tasks.length >= 25, `the task list was read from the source (${tasks.length} tasks)`);
ok(new Set(tasks.map((t) => t.name)).size === tasks.length, 'no task is listed twice');
ok(tasks.every((t) => ['AI_MODEL_SUMMARY', 'AI_MODEL_INSIGHTS', 'AI_MODEL_TOOLS', 'AI_MODEL_ASK'].includes(t.env)), 'every task names one of the four model settings');
ok(tasks.every((t) => ['low', 'medium', 'high'].includes(t.effort)), 'every effort is low, medium or high');
ok(tasks.every((t) => t.maxTokens >= 500 && t.maxTokens <= 32000), 'every token ceiling is between 500 and 32000');
const same = (t) => { try { assert.deepEqual({ ...taskConfig(t.name), model: 0 }, { model: 0, effort: t.effort, maxTokens: t.maxTokens, ...(t.timeoutMs && { timeoutMs: t.timeoutMs }) }); return true; } catch { return false; } };
ok(tasks.every(same), 'taskConfig returns exactly what the list says for every task');

const limit = (file) => { for (const [pat, v] of Object.entries(cfg.functions)) { const m = pat.match(/^(.*)\{([^}]+)\}(.*)$/); const names = m ? m[2].split(',').map((x) => m[1] + x + m[3]) : [pat]; if (names.includes(file)) return v.maxDuration; } return null; };
const askLimit = limit('api/ask.js'), toolsLimit = limit('api/tools.js'), acrossLimit = limit('api/across.js');
ok(askLimit === 60 && toolsLimit === 300 && acrossLimit === 300, 'Ask and Insights have 60 s, Create tools and Across 300 s');
const DEFAULT_S = 55;
ok(DEFAULT_S < askLimit, 'the 55 s default timeout is inside the 60 s limit, so a stuck call fails with a message instead of the function being cut off');
const long = tasks.filter((t) => t.timeoutMs && t.timeoutMs / 1000 >= askLimit);
ok(long.every((t) => /^(flashcards|quiz|studymap|across)/.test(t.name)), `only study-engine and Across tasks may run longer than 60 s (${long.map((t) => t.name).join(', ')})`);
ok(tasks.every((t) => !t.timeoutMs || t.timeoutMs / 1000 <= toolsLimit - 60), 'a timeout leaves the function at least a minute to answer');
ok(tasks.filter((t) => !t.timeoutMs).every((t) => !/^(flashcards|quiz|studymap)$/.test(t.name)), 'the long study tasks all set a timeout of their own');
const by = Object.fromEntries(tasks.map((t) => [t.name, t]));
for (const k of ['flashcards', 'quiz']) {
  ok(by[`${k}:verify`].timeoutMs < by[k].timeoutMs && by[`${k}:recheck`].timeoutMs < by[`${k}:verify`].timeoutMs, `${k}: the check is shorter than the writing, and the re-check shorter than the check`);
  ok(by[`${k}:recheck`].maxTokens < by[`${k}:verify`].maxTokens && by[`${k}:verify`].maxTokens < by[k].maxTokens, `${k}: the checks have smaller token ceilings than the writing`);
}
ok(by.ask.maxTokens < by.insights.maxTokens && by.ask.effort === 'low', 'Ask is a quick, short answer');
ok(['ask', 'grade', 'expand', 'across:ask'].every((n) => by[n].effort === 'low') && by.grade.maxTokens <= 2000 && by.expand.maxTokens <= 1000, 'quick lookups (ask, grade, expand) use low effort and small ceilings');

// a timeout given to complete() reaches the request
const realFetch = globalThis.fetch, realTimeout = AbortSignal.timeout;
const seen = [];
AbortSignal.timeout = (ms) => { seen.push(ms); return realTimeout.call(AbortSignal, 60000); };
globalThis.fetch = async () => new Response(JSON.stringify({ content: [{ type: 'text', text: 'x' }], model: 'm', usage: {} }), { status: 200 });
const p = anthropicProvider('test-key-not-real');
await p.complete({ model: 'm', system: 's', messages: [], maxTokens: 10 });
await p.complete({ model: 'm', system: 's', messages: [], maxTokens: 10, timeoutMs: 170_000 });
globalThis.fetch = realFetch; AbortSignal.timeout = realTimeout;
ok(seen.join() === '55000,170000', `complete() waits 55 s unless it is given a timeout (${seen.join(', ')} ms)`);

console.log(`\n${pass} checks passed`);
