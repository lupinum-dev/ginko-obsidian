// src/frameworks/ginko/modifiers/__tests__/ginko-snippet.test.ts
import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { snippetModifier } from '../snippet-modifier'; // Adjust path if needed

const snippetTestCases: ModifierTestCase[] = [
  // {
  //   name: 'transform snippet block',
  //   input: {
  //     '01': '::snippet{id="b6a5a8b0"}',
  //     '02': 'This will be shown in the snippet',
  //     '03': '::'
  //   },
  //   expected: {
  //     '01': '::ginko-snippet-source{id="b6a5a8b0"}',
  //     '02': 'This will be shown in the snippet',
  //     '03': '::'
  //   }
  // },
  // {
  //   name: 'transform snippet block with no properties',
  //   input: {
  //     '01': '::snippet',
  //     '02': 'Content',
  //     '03': '::'
  //   },
  //   expected: {
  //     '01': '::ginko-snippet-source',
  //     '02': 'Content',
  //     '03': '::'
  //   }
  // },
  // {
  //   name: 'transform inline snippet',
  //   input: ':snippet{id="x6532c60"}', // Inline elements are often single lines
  //   expected: ':ginko-snippet{id="x6532c60"}'
  // },
  // {
  //   name: 'transform inline snippet with no properties',
  //   input: ':snippet',
  //   expected: ':ginko-snippet'
  // },
  // {
  //   name: 'integration test with inline and block snippets',
  //   input: {
  //     '01': '# Snippet',
  //     '02': '',
  //     '03': 'Vor den Quizzes, :snippet{id="b6a5a8b0"} entspanne dich mit einem **TIC-TAC-TOE** Turnier gegen den Computer. Das Turnier gilt als gewonnen, wenn einer der beiden Spieler 10 Siege :snippet{id="x6532c60"}',
  //     '04': '',
  //     '05': '::snippet{id="b6a5a8b0"}',
  //     '06': 'This will be shown in the snippet  ',
  //     '07': '::',
  //     '08': '::snippet{id="x6532c60"}',
  //     '09': 'This will be shown in the other snippet  ',
  //     '10': '$a=0$ und $H=1$  ', // Assuming math is just text here
  //     '11': '::'
  //   },
  //   expected: {
  //     '01': '# Snippet',
  //     '02': '',
  //     '03': 'Vor den Quizzes, :ginko-snippet{id="b6a5a8b0"} entspanne dich mit einem **TIC-TAC-TOE** Turnier gegen den Computer. Das Turnier gilt als gewonnen, wenn einer der beiden Spieler 10 Siege :ginko-snippet{id="x6532c60"}',
  //     '04': '',
  //     '05': '::ginko-snippet-source{id="b6a5a8b0"}',
  //     '06': 'This will be shown in the snippet  ',
  //     '07': '::',
  //     '08': '::ginko-snippet-source{id="x6532c60"}',
  //     '09': 'This will be shown in the other snippet  ',
  //     '10': '$a=0$ und $H=1$  ',
  //     '11': '::'
  //   }
  // },
  // {
  //   name: 'should not modify non-snippet block',
  //   input: {
  //     '01': '::note',
  //     '02': 'Content',
  //     '03': '::'
  //   },
  //   expected: { // Expect identical output
  //     '01': '::note',
  //     '02': 'Content',
  //     '03': '::'
  //   }
  // },
  // {
  //   name: 'should not modify non-snippet inline block',
  //   input: ':other{id="123"}',
  //   expected: ':other{id="123"}'
  // }
];

runModifierTests('Snippet Modifier', [snippetModifier], snippetTestCases);
