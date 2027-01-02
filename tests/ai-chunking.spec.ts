import { expect, test } from '@playwright/test';
import { embeddingInput, splitIntoChunks } from '../src/server/ai/chunking.ts';

test('splits PDF pages into one passage per section, carrying headings across pages', () => {
  const chunks = splitIntoChunks([
    { page: 1, text: 'Values and Types\n1. What is a value?\nA value is a piece of data,\nsuch as text or a number.\n2. undefined versus null' },
    { page: 2, text: 'Both mean no value.\n3. Type coercion\nJavaScript converts types.\nThe loose operator == converts first.' },
  ]);

  expect(chunks).toEqual([
    { heading: null, page: 1, text: 'Values and Types' },
    { heading: '1. What is a value?', page: 1, text: 'A value is a piece of data, such as text or a number.' },
    { heading: '2. undefined versus null', page: 2, text: 'Both mean no value.' },
    { heading: '3. Type coercion', page: 2, text: 'JavaScript converts types. The loose operator == converts first.' },
  ]);
  expect(embeddingInput(chunks[3], 'Values and types')).toBe(
    'Values and types\n3. Type coercion\nJavaScript converts types. The loose operator == converts first.');
});

test('keeps lesson paragraphs together up to the size limit and splits longer text by sentence', () => {
  const lesson = 'First paragraph.\n\nSecond paragraph.';
  expect(splitIntoChunks([{ page: null, text: lesson }])).toEqual([
    { heading: null, page: null, text: 'First paragraph.\n\nSecond paragraph.' },
  ]);

  const sentence = 'This sentence has about forty characters. ';
  const long = splitIntoChunks([{ page: null, text: sentence.repeat(60) }], 200);
  expect(long.length).toBeGreaterThan(1);
  expect(long.every(chunk => chunk.text.length <= 200)).toBe(true);
  expect(long.map(chunk => chunk.text).join(' ')).toBe(sentence.repeat(60).trim());
});

test('ignores empty text, such as a scanned PDF page', () => {
  expect(splitIntoChunks([{ page: 1, text: '   \n\n ' }])).toEqual([]);
});
