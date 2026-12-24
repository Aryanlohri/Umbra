import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { detectVocabularyCorrection, parseMachineVoiceCommand } from '../lib/commands';
import { looksLikeMarkdown, parseMarkdownToBlocks } from '../lib/markdown';
import {
  applyDeveloperSyntax,
  echoesPrompt,
  isWhisperHallucination,
  parseSlashBlock,
  shouldDistrustEmptyCleanup,
  stripThinkTags,
} from '../lib/transcript';
import { parseComposedBlocks } from '../lib/composer';
import { parseImportedLetters } from '../lib/export';
import { decodeShareLetter, encodeShareLetter } from '../lib/share';
import {
  applyVoiceMutation,
  detectLiveVoiceIntent,
  parseSpokenStructuredBlock,
  parseVoiceMutation,
} from '../lib/voiceIntent';
import { detectInlineMarginCalc, evaluateMarginMath } from '../lib/marginCalc';
import { createWelcomeLetter } from '../lib/types';
import {
  collectAllTags,
  createLetter,
  filterLetters,
  formatReadTime,
  letterCharCount,
  letterPlainText,
  letterTitle,
  letterToMarkdown,
  letterWordCount,
  normalizeTag,
  uid,
} from '../lib/types';

describe('commands', () => {
  it('parses ribbon, dark mode, undo/redo, new sheet, margin notes, and headings', () => {
    assert.deepEqual(parseMachineVoiceCommand('red ribbon'), { type: 'ribbon', mode: 'red' });
    assert.deepEqual(parseMachineVoiceCommand('switch to black ribbon.'), { type: 'ribbon', mode: 'black' });
    assert.deepEqual(parseMachineVoiceCommand('drop ink'), { type: 'darkMode', targetDark: true });
    assert.deepEqual(parseMachineVoiceCommand('clear eclipse!'), { type: 'darkMode', targetDark: false });
    assert.deepEqual(parseMachineVoiceCommand('undo that'), { type: 'undo' });
    assert.deepEqual(parseMachineVoiceCommand('redo'), { type: 'redo' });
    assert.deepEqual(parseMachineVoiceCommand('fresh sheet'), { type: 'newSheet' });
    assert.deepEqual(parseMachineVoiceCommand('margin note: call Sam on Friday'), {
      type: 'marginNote',
      text: 'call Sam on Friday',
    });
    assert.deepEqual(parseMachineVoiceCommand('new heading: Autumn Plan'), {
      type: 'title',
      text: 'Autumn Plan',
    });
    assert.equal(parseMachineVoiceCommand('just a normal spoken sentence'), null);
  });

  it('detects single-word vocabulary corrections cleanly', () => {
    assert.equal(detectVocabularyCorrection('Meet Kuber tomorrow', 'Meet Kubera tomorrow'), 'Kubera');
    assert.equal(detectVocabularyCorrection('one two', 'one two three'), null);
    assert.equal(detectVocabularyCorrection('foo bar', 'baz qux'), null);
  });
});

describe('markdown', () => {
  it('detects Markdown structure and parses headings, code, tables, checklists, and quotes', () => {
    const md = [
      '# Field Notes',
      '',
      '> Silence sharpens ink.',
      '',
      '- [x] Draft intro',
      '- [ ] Check margin bell',
      '',
      '```ts',
      'export const ink = "obsidian";',
      '```',
      '',
      '| Item | Status |',
      '| --- | --- |',
      '| Platen | Ready |',
      '',
      'Final paragraph line.',
    ].join('\n');

    assert.equal(looksLikeMarkdown(md), true);
    assert.equal(looksLikeMarkdown('Plain conversational text.'), false);

    const blocks = parseMarkdownToBlocks(md);
    assert.equal(blocks.length, 6);
    assert.equal(blocks[0].kind, 'title');
    assert.equal(blocks[0].text, 'Field Notes');
    assert.equal(blocks[1].kind, 'quote');
    assert.equal(blocks[2].kind, 'checklist');
    assert.equal(blocks[2].items?.[0].checked, true);
    assert.equal(blocks[2].items?.[1].checked, false);
    assert.equal(blocks[3].kind, 'code');
    assert.equal(blocks[3].language, 'ts');
    assert.equal(blocks[4].kind, 'table');
    assert.deepEqual(blocks[4].columns, ['Item', 'Status']);
    assert.deepEqual(blocks[4].rows, [['Platen', 'Ready']]);
    assert.equal(blocks[5].kind, 'text');
  });
});

describe('transcript guards & slash parser', () => {
  it('filters Whisper silence hallucinations only when no_speech_prob supports it', () => {
    assert.equal(isWhisperHallucination('Thank you for watching.', [{ no_speech_prob: 0.72 }]), true);
    assert.equal(isWhisperHallucination('Thank you for watching.', [{ no_speech_prob: 0.02 }]), false);
    assert.equal(isWhisperHallucination('Subtitles by the Amara.org community', [{ no_speech_prob: 0.5 }]), true);
    assert.equal(isWhisperHallucination('Let us review the Q4 roadmap', [{ no_speech_prob: 0.9 }]), false);
  });

  it('strips think tags, catches prompt echoes, and distrusts empty cleanups of long input', () => {
    assert.equal(stripThinkTags('<think>internal reasoning</think>Clean line.'), 'Clean line.');
    const prompt = 'You turn a person spoken dictation into writing for a letter typed on a typewriter.';
    assert.equal(echoesPrompt(prompt, 'short note', [prompt]), true);
    assert.equal(echoesPrompt('Here is my clean short note.', 'short note', [prompt]), false);
    assert.equal(shouldDistrustEmptyCleanup('a'.repeat(65)), true);
    assert.equal(shouldDistrustEmptyCleanup('short'), false);
  });

  it('applies offline developer syntax and parses slash blocks', () => {
    assert.equal(applyDeveloperSyntax('pass user underscore id with dash dash fix period'), 'pass user_id with --fix.');
    assert.equal(parseSlashBlock('/title Evening Draft').kind, 'title');
    assert.equal(parseSlashBlock('/code bash\ngit status').language, 'bash');
    const diag = parseSlashBlock('/diagram\nDraft -> Review? -> Ship');
    assert.equal(diag.kind, 'diagram');
    assert.equal(diag.nodes?.length, 3);
    assert.equal(diag.nodes?.[1].shape, 'diamond');
    assert.equal(diag.edges?.length, 2);
  });
});

describe('composer parser', () => {
  it('parses structured LLM JSON pieces safely even with think tags and prose', () => {
    const raw = `<think>plan</think>{"pieces":[
      {"type":"title","text":"Release Checklist"},
      {"type":"checklist","items":["[x] Typecheck","Build app"]},
      {"type":"table","headers":["Col A","Col B"],"rows":[["1","2"]]},
      {"type":"diagram","title":"Flow","nodes":[{"id":"a","label":"Mic","shape":"ellipse"},{"id":"b","label":"Ink","shape":"box"}],"edges":[{"from":"a","to":"b"}]}
    ]}`;
    const blocks = parseComposedBlocks(raw, 'original speech');
    assert.ok(blocks);
    assert.equal(blocks.length, 4);
    assert.equal(blocks[0].rawTranscript, 'original speech');
    assert.equal(blocks[1].items?.[0].checked, true);
    assert.deepEqual(blocks[2].columns, ['Col A', 'Col B']);
    assert.equal(blocks[3].nodes?.length, 2);
    assert.equal(parseComposedBlocks('not json at all', 'speech'), null);
  });
});

describe('types & export import helpers', () => {
  it('computes title, plain text, char count, and Markdown with Mermaid and margin notes', () => {
    const letter = createLetter();
    letter.blocks = [
      { id: uid(), kind: 'title', text: 'Autumn Memo' },
      { id: uid(), kind: 'text', text: 'Hello world' },
      {
        id: uid(),
        kind: 'diagram',
        text: 'Pipeline',
        nodes: [
          { id: 'n0', label: 'Voice', shape: 'ellipse' },
          { id: 'n1', label: 'Paper', shape: 'box' },
        ],
        edges: [{ from: 'n0', to: 'n1' }],
      },
    ];
    letter.marginNotes = [{ id: uid(), text: 'Verify Friday', createdAt: letter.createdAt, color: 'red' }];

    assert.equal(letterTitle(letter), 'Autumn Memo');
    assert.ok(letterPlainText(letter).includes('AUTUMN MEMO'));
    assert.ok(letterCharCount(letter) > 20);
    assert.ok(letterWordCount(letter) >= 6);
    assert.equal(formatReadTime(0), '0 min read');
    assert.equal(formatReadTime(220), '1 min read');
    assert.equal(formatReadTime(450), '3 min read');

    // Tags normalization, counting, and combined query+tag filtering
    assert.equal(normalizeTag('#Work Notes!!'), 'work-notes');
    const l2 = createLetter();
    l2.tags = ['work', 'drafts'];
    l2.blocks = [{ id: uid(), kind: 'text', text: 'Quarterly update' }];
    letter.tags = ['Work'];
    const tags = collectAllTags([letter, l2]);
    assert.equal(tags[0].tag, 'work');
    assert.equal(tags[0].count, 2);
    assert.equal(filterLetters([letter, l2], 'quarterly', 'work').length, 1);
    assert.equal(filterLetters([letter, l2], '', 'drafts').length, 1);
    const md = letterToMarkdown(letter);
    assert.ok(md.includes('# Autumn Memo'));
    assert.ok(md.includes('```mermaid'));
    assert.ok(md.includes('Margin note:* Verify Friday'));
  });

  it('imports both native Umbra JSON backups and legacy pages.json files', () => {
    const native = createLetter();
    native.blocks = [{ id: 'b1', kind: 'text', text: 'Native Umbra sheet' }];
    const importedNative = parseImportedLetters(JSON.stringify({ app: 'umbra', letters: [native] }));
    assert.equal(importedNative.length, 1);
    assert.equal(importedNative[0].blocks[0].text, 'Native Umbra sheet');

    const legacyPayload = JSON.stringify([
      {
        createdAt: 756000000,
        updatedAt: 756000100,
        glyphs: [
          { text: 'Hello ' },
          { text: 'bad', struck: true },
          { text: 'archive!' },
          { block: 'blk1' },
        ],
        blocks: [{ id: 'blk1', kind: 'title', text: 'Imported Heading' }],
      },
    ]);
    const importedLegacy = parseImportedLetters(legacyPayload);
    assert.equal(importedLegacy.length, 1);
    assert.equal(importedLegacy[0].blocks[0].text, 'Hello archive!');
    assert.equal(importedLegacy[0].blocks[1].kind, 'title');
    assert.equal(importedLegacy[0].blocks[1].text, 'Imported Heading');
  });
});

describe('zero-backend share links', () => {
  it('round-trips a rich Umbra letter through encode/decode and rejects malformed tokens', async () => {
    const letter = createLetter();
    letter.style = { ...letter.style, paper: 'ivory', ink: 'blueBlack' };
    letter.blocks = [
      { id: 't1', kind: 'title', text: 'Shared Note' },
      { id: 'p1', kind: 'text', text: 'Written straight to the URL hash — zero servers.', accent: 'red' },
      { id: 'c1', kind: 'checklist', text: '', items: [{ id: 'i1', text: 'Verify link', checked: true }] },
    ];
    letter.marginNotes = [{ id: 'm1', text: 'Side thought', createdAt: letter.createdAt, color: 'red' }];

    const token = await encodeShareLetter(letter);
    assert.ok(token.startsWith('z.') || token.startsWith('j.'));

    const decoded = await decodeShareLetter(`#s=${token}`);
    assert.ok(decoded);
    assert.equal(decoded.style.paper, 'ivory');
    assert.equal(decoded.blocks.length, 3);
    assert.equal(decoded.blocks[1].accent, 'red');
    assert.equal(decoded.blocks[2].items?.[0].checked, true);
    assert.equal(decoded.marginNotes?.[0].text, 'Side thought');
    assert.notEqual(decoded.id, letter.id);

    assert.equal(await decodeShareLetter('#s=invalid'), null);
    assert.equal(await decodeShareLetter('x.AAAA'), null);
  });
});

describe('live spoken structured blocks', () => {
  it('detects table, code, checklist, diagram, quote, and title intents mid-utterance', () => {
    assert.equal(detectLiveVoiceIntent('make a table')?.kind, 'table');
    assert.equal(detectLiveVoiceIntent('create a 3 by 2 table')?.kind, 'table');
    assert.deepEqual(detectLiveVoiceIntent('create a 3 by 2 table')?.tableDims, { cols: 3, rows: 2 });
    assert.equal(detectLiveVoiceIntent('write a python function')?.kind, 'code');
    assert.equal(detectLiveVoiceIntent('write a python function')?.language, 'python');
    assert.equal(detectLiveVoiceIntent('write code in typescript debounce')?.language, 'ts');
    assert.equal(detectLiveVoiceIntent('make a checklist')?.kind, 'checklist');
    assert.equal(detectLiveVoiceIntent('draw a diagram')?.kind, 'diagram');
    assert.equal(detectLiveVoiceIntent('add a quote')?.kind, 'quote');
    assert.equal(detectLiveVoiceIntent('make a title')?.kind, 'title');
    assert.equal(detectLiveVoiceIntent('hello just dictating a normal sentence here'), null);
  });

  it('builds structured table, code, checklist, diagram, quote, and title blocks offline', () => {
    const tableWithRows = parseSpokenStructuredBlock(
      'make a table with columns item, price, qty rows apple, 2, 5; orange, 3, 2',
    );
    assert.equal(tableWithRows?.kind, 'table');
    assert.deepEqual(tableWithRows?.columns, ['item', 'price', 'qty']);
    assert.deepEqual(tableWithRows?.rows, [
      ['apple', '2', '5'],
      ['orange', '3', '2'],
    ]);

    const semiTable = parseSpokenStructuredBlock('make a table item, status; platen, ready; ribbon, red');
    assert.deepEqual(semiTable?.columns, ['item', 'status']);
    assert.deepEqual(semiTable?.rows, [
      ['platen', 'ready'],
      ['ribbon', 'red'],
    ]);

    const headerTable = parseSpokenStructuredBlock('make a table item, owner, status');
    assert.deepEqual(headerTable?.columns, ['item', 'owner', 'status']);
    assert.equal(headerTable?.rows?.length, 1);

    const dimsTable = parseSpokenStructuredBlock('make a 4 column table');
    assert.equal(dimsTable?.columns?.length, 4);
    assert.equal(dimsTable?.rows?.length, 2);

    const topicTable = parseSpokenStructuredBlock('make a table for launch week');
    assert.deepEqual(topicTable?.columns, ['Item', 'Notes', 'Status']);
    assert.equal(topicTable?.rows?.[0][0], 'launch week');

    const dimsAfterTable = parseSpokenStructuredBlock('make a table with 4 columns');
    assert.equal(dimsAfterTable?.columns?.length, 4);
    assert.deepEqual(dimsAfterTable?.rows?.[0], ['', '', '', '']);

    const pyCode = parseSpokenStructuredBlock(
      'write code in python def greet open paren user underscore name close paren colon new line return user underscore name',
    );
    assert.equal(pyCode?.kind, 'code');
    assert.equal(pyCode?.language, 'python');
    assert.ok(pyCode?.text.includes('def greet(user_name):'));
    assert.ok(pyCode?.text.includes('\nreturn user_name'));

    const bashCode = parseSpokenStructuredBlock('create bash script git status');
    assert.equal(bashCode?.language, 'bash');
    assert.equal(bashCode?.text, 'git status');

    const sqlCode = parseSpokenStructuredBlock('write a sql query select id from notes');
    assert.equal(sqlCode?.language, 'sql');

    const checklist = parseSpokenStructuredBlock('make a checklist buy paper, oil platen, and test bell');
    assert.equal(checklist?.kind, 'checklist');
    assert.deepEqual(
      checklist?.items?.map((i) => i.text),
      ['buy paper', 'oil platen', 'test bell'],
    );

    const diagram = parseSpokenStructuredBlock('draw a diagram draft leads to review? to ship');
    assert.equal(diagram?.kind, 'diagram');
    assert.equal(diagram?.nodes?.length, 3);
    assert.equal(diagram?.nodes?.[1].shape, 'diamond');
    assert.equal(diagram?.edges?.length, 2);

    const quote = parseSpokenStructuredBlock('add a quote Stillness sharpens every stroke.');
    assert.equal(quote?.kind, 'quote');
    assert.equal(quote?.text, 'Stillness sharpens every stroke.');

    const title = parseSpokenStructuredBlock('make a title Winter Notes');
    assert.equal(title?.kind, 'title');
    assert.equal(title?.text, 'Winter Notes');
  });

  it('mutates existing table, checklist, diagram, and tail blocks hands-free', () => {
    const welcome = createWelcomeLetter();
    assert.equal(welcome.pinned, true);
    assert.ok(welcome.blocks.some((b) => b.kind === 'table'));
    assert.ok(welcome.blocks.some((b) => b.kind === 'checklist'));

    const addRow = parseVoiceMutation('add a row "new quote", Italic pull quote');
    assert.equal(addRow?.type, 'addRow');
    const afterRow = applyVoiceMutation(welcome.blocks, addRow!);
    assert.ok(afterRow);
    const tbl = afterRow.blocks.find((b) => b.kind === 'table')!;
    assert.equal(tbl.rows?.length, 5);

    const check = parseVoiceMutation('check off Replay');
    assert.equal(check?.type, 'checkItem');
    const afterCheck = applyVoiceMutation(afterRow.blocks, check!);
    assert.ok(afterCheck);
    const list = afterCheck.blocks.find((b) => b.kind === 'checklist')!;
    assert.equal(list.items?.[0].checked, true);

    const addTask = parseVoiceMutation('add task Export video reel');
    assert.equal(addTask?.type, 'addChecklistItem');
    const afterTask = applyVoiceMutation(afterCheck.blocks, addTask!);
    assert.ok(afterTask);
    assert.equal(afterTask.blocks.find((b) => b.kind === 'checklist')?.items?.length, 4);

    const conn = parseVoiceMutation('connect Pencil draft to Ship');
    assert.equal(conn?.type, 'connectNodes');
    const afterConn = applyVoiceMutation(afterTask.blocks, conn!);
    assert.ok(afterConn);
    assert.equal(afterConn.blocks.find((b) => b.kind === 'diagram')?.edges?.length, 3);

    const conv = parseVoiceMutation('turn that into a quote');
    assert.equal(conv?.type, 'convertLast');
    const afterConv = applyVoiceMutation([{ id: 'x', kind: 'text', text: 'Ink settles.' }], conv!);
    assert.equal(afterConv?.blocks[0].kind, 'quote');
  });
});

describe('graphite margin calculator', () => {
  it('safely evaluates arithmetic, percentages, and trailing inline equations', () => {
    assert.equal(evaluateMarginMath('calculate 15% of 4,200', true)?.formatted, '630');
    assert.equal(evaluateMarginMath('what is 240 times 1.18', true)?.formatted, '283.2');
    assert.equal(evaluateMarginMath('20% off 150', true)?.formatted, '120');
    assert.equal(evaluateMarginMath('100 + 18%', true)?.formatted, '118');
    assert.equal(evaluateMarginMath('(12 + 8) * 3 =', true)?.formatted, '60');
    assert.equal(evaluateMarginMath('404 =', true), null);
    assert.equal(evaluateMarginMath('just normal prose with 42', true), null);
    assert.equal(evaluateMarginMath('10 / 0 =', true), null);
    assert.equal(detectInlineMarginCalc('Budget total: 240 * 1.18 =')?.formatted, '283.2');
    assert.equal(detectInlineMarginCalc('No equals sign here'), null);
  });
});

describe('specimen folio', () => {
  it('seeds a pinned guide sheet featuring table, checklist, code, diagram, and margin note', () => {
    const specimen = createWelcomeLetter();
    assert.equal(specimen.pinned, true);
    assert.deepEqual(specimen.tags, ['guide']);
    const kinds = new Set(specimen.blocks.map((b) => b.kind));
    for (const k of ['title', 'text', 'quote', 'table', 'checklist', 'code', 'diagram'] as const) {
      assert.ok(kinds.has(k), `missing block kind: ${k}`);
    }
    assert.equal(specimen.marginNotes?.length, 1);
  });
});
