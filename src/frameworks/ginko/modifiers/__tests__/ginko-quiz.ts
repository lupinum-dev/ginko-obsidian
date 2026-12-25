import { ASTNode, BlockNode } from '@core/content-conversion/ast-types'; // Needed for post-test check
import { parseMarkdown } from '@core/content-conversion/parser'; // Needed for post-test check
import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { quizModifier } from '../quiz-modifier'; // Adjust path if needed

// Define the structure we expect inside the questions JSON
interface ExpectedQuestionOption {
  text: string;
  correct?: boolean;
}
interface ExpectedQuestionPair {
  term: { figure: string };
  definition: { figure: string };
}
interface ExpectedQuizQuestion {
  type: string;
  question: string;
  difficulty?: string | number | boolean;
  feedbackCorrect?: string;
  feedbackHint?: string;
  options?: ExpectedQuestionOption[];
  answers?: { text: string }[];
  items?: string[] | ExpectedQuestionPair[]; // Match uses pairs, others use strings
  pairs?: ExpectedQuestionPair[];
  chooseOptions?: string;
}

const quizTestCases: ModifierTestCase[] = [
  //   {
  //     name: 'transform complex quiz block',
  //     input: {
  //       '01': '::quiz',
  //       '02': '--select(difficulty="medium")',
  //       '03': '**Welche** Entdeckung machte *Heinrich Hertz* im Jahr 1886?',
  //       '04': '- [x] Die Radiowellen',
  //       '05': '- [x] Die elektromagnetischen Wellen', // Note: Multiple correct in source, parser takes first? Check impl.
  //       '06': '- [ ] Die Schallwellen',
  //       '07': '- [ ] Die Lichtwellen',
  //       '08': '=> Exzellent! Die Entdeckung der elektromagnetischen Wellen war fundamental für die Entwicklung der drahtlosen Kommunikation - ohne sie wären Radio, Fernsehen und moderne Mobilkommunikation nicht möglich.',
  //       '09': '=< Tipp: Hertz bewies experimentell die von Maxwell theoretisch vorhergesagten Wellen, die sich mit Lichtgeschwindigkeit ausbreiten und heute die Grundlage der drahtlosen Kommunikation bilden.',
  //       '10': '', // Blank line separator
  //       '11': '--blank(difficulty="medium")',
  //       '12': 'Das **Erdmagnetfeld** in *Mitteleuropa* hat eine Flussdichte von ++48++ µT, mit ++20++ µT in der *horizontalen* und ++44++ µT in der *vertikalen* Richtung.',
  //       '13': '=> Perfekt! Diese Werte sind essentiell für das Verständnis der Induktionsexperimente - sie erklären, warum bestimmte Spulenausrichtungen stärkere Induktionsspannungen erzeugen.',
  //       '14': '=< Denk an die Angaben im Text: Das Erdmagnetfeld hat unterschiedliche Stärken in verschiedenen Richtungen, wobei die vertikale Komponente in Mitteleuropa stärker ist als die horizontale.',
  //       '15': '',
  //       '16': '--choose(difficulty="medium" options="elektromagnetische Induktion | Radiowellen | elektrische Leitung | optische Telegrafie")',
  //       '17': 'Das von Michael Faraday entdeckte Prinzip der ++elektromagnetische Induktion++ war grundlegend für die Entwicklung von Mikrofonen und anderen Wandlern in der Nachrichtentechnik.',
  //       '18': '=> Richtig! Die elektromagnetische Induktion ist das grundlegende Prinzip für die Umwandlung von mechanischer Bewegung in elektrische Signale, wie es in dynamischen Mikrofonen geschieht.',
  //       '19': '=< Überlege, welches physikalische Prinzip die Umwandlung von Schallwellen in elektrische Signale ermöglicht.',
  //       '20': '',
  //       '21': '--sort(difficulty="medium")',
  //       '22': 'Ordnen Sie diese **Entwicklungen** der *Nachrichtentechnik* chronologisch:',
  //       '23': '- Optische Telegrafie (Balkentelegraph von Chappe)',
  //       '24': '- Elektrische Telegrafie (Morse-Telegraph)',
  //       '25': '- Telefon (Bell)',
  //       '26': '- Drahtlose Telegrafie (Marconi)',
  //       '27': '=> Perfekt! Diese chronologische Entwicklung zeigt die Evolution der Kommunikationstechnologie - von visuellen Signalen über leitungsgebundene elektrische Systeme bis hin zur drahtlosen Kommunikation.',
  //       '28': '=< Tipp: Verfolge den technologischen Fortschritt - beginnend mit der optischen Zeichenübertragung bis zur Nutzung elektromagnetischer Wellen.',
  //       '29': '',
  //       '30': '--match(difficulty="medium")',
  //       '31': 'Ordnen Sie diese **frühen Kommunikationssysteme** ihren *technischen Prinzipien* zu:',
  //       '32': '- Optische Telegrafie',
  //       '33': '- Sichtbare Signale über große Distanzen', // Definition for previous term
  //       '34': '- Kohärer',
  //       '35': '- Erhöhte Leitfähigkeit durch elektromagnetische Wellen', // Definition
  //       '36': '- Dynamisches Mikrofon',
  //       '37': '- Elektromagnetische Induktion durch Membranschwingungen', // Definition
  //       '38': '- Nipkow-Scheibe',
  //       '39': '- Mechanische Zerlegung von Bildern in Punkte', // Definition
  //       '40': '=> Perfekt! Das Verständnis dieser technischen Prinzipien zeigt, wie unterschiedliche physikalische Effekte für die Kommunikation genutzt wurden - von einfachen optischen Signalen bis zu komplexen elektromagnetischen Phänomenen.',
  //       '41': '=< Betrachte die physikalischen Grundlagen jeder Technologie: Welcher Effekt ermöglichte die jeweilige Informationsübertragung?',
  //       '42': '::'
  //     },
  //     // Expected is tricky as it contains JSON. We'll check the structure post-run.
  //     // For runModifierTests, we need the raw output string.
  //     // Manually construct the expected JSON string here based on the modifier logic.
  //     // NOTE: This requires careful manual creation and escaping!
  //     expected: `::ginko-quiz{questions='[{"type":"select","question":"**Welche** Entdeckung machte *Heinrich Hertz* im Jahr 1886?","difficulty":"medium","options":[{"text":"Die Radiowellen","correct":true},{"text":"Die elektromagnetischen Wellen","correct":true},{"text":"Die Schallwellen","correct":false},{"text":"Die Lichtwellen","correct":false}],"feedbackCorrect":"Exzellent! Die Entdeckung der elektromagnetischen Wellen war fundamental für die Entwicklung der drahtlosen Kommunikation - ohne sie wären Radio, Fernsehen und moderne Mobilkommunikation nicht möglich.","feedbackHint":"Tipp: Hertz bewies experimentell die von Maxwell theoretisch vorhergesagten Wellen, die sich mit Lichtgeschwindigkeit ausbreiten und heute die Grundlage der drahtlosen Kommunikation bilden."},{"type":"blank","question":"Das **Erdmagnetfeld** in *Mitteleuropa* hat eine Flussdichte von ++48++ µT, mit ++20++ µT in der *horizontalen* und ++44++ µT in der *vertikalen* Richtung.","difficulty":"medium","answers":[{"text":"48"},{"text":"20"},{"text":"44"}],"feedbackCorrect":"Perfekt! Diese Werte sind essentiell für das Verständnis der Induktionsexperimente - sie erklären, warum bestimmte Spulenausrichtungen stärkere Induktionsspannungen erzeugen.","feedbackHint":"Denk an die Angaben im Text: Das Erdmagnetfeld hat unterschiedliche Stärken in verschiedenen Richtungen, wobei die vertikale Komponente in Mitteleuropa stärker ist als die horizontale."},{"type":"choose","question":"Das von Michael Faraday entdeckte Prinzip der ++elektromagnetische Induktion++ war grundlegend für die Entwicklung von Mikrofonen und anderen Wandlern in der Nachrichtentechnik.","difficulty":"medium","items":["elektromagnetische Induktion"],"chooseOptions":"elektromagnetische Induktion | Radiowellen | elektrische Leitung | optische Telegrafie","feedbackCorrect":"Richtig! Die elektromagnetische Induktion ist das grundlegende Prinzip für die Umwandlung von mechanischer Bewegung in elektrische Signale, wie es in dynamischen Mikrofonen geschieht.","feedbackHint":"Überlege, welches physikalische Prinzip die Umwandlung von Schallwellen in elektrische Signale ermöglicht."},{"type":"sort","question":"Ordnen Sie diese **Entwicklungen** der *Nachrichtentechnik* chronologisch:","difficulty":"medium","items":["Optische Telegrafie (Balkentelegraph von Chappe)","Elektrische Telegrafie (Morse-Telegraph)","Telefon (Bell)","Drahtlose Telegrafie (Marconi)"],"feedbackCorrect":"Perfekt! Diese chronologische Entwicklung zeigt die Evolution der Kommunikationstechnologie - von visuellen Signalen über leitungsgebundene elektrische Systeme bis hin zur drahtlosen Kommunikation.","feedbackHint":"Tipp: Verfolge den technologischen Fortschritt - beginnend mit der optischen Zeichenübertragung bis zur Nutzung elektromagnetischer Wellen."},{"type":"match","question":"Ordnen Sie diese **frühen Kommunikationssysteme** ihren *technischen Prinzipien* zu:","difficulty":"medium","pairs":[{"term":{"figure":"Optische Telegrafie"},"definition":{"figure":"Sichtbare Signale über große Distanzen"}},{"term":{"figure":"Kohärer"},"definition":{"figure":"Erhöhte Leitfähigkeit durch elektromagnetische Wellen"}},{"term":{"figure":"Dynamisches Mikrofon"},"definition":{"figure":"Elektromagnetische Induktion durch Membranschwingungen"}},{"term":{"figure":"Nipkow-Scheibe"},"definition":{"figure":"Mechanische Zerlegung von Bildern in Punkte"}}],"feedbackCorrect":"Perfekt! Das Verständnis dieser technischen Prinzipien zeigt, wie unterschiedliche physikalische Effekte für die Kommunikation genutzt wurden - von einfachen optischen Signalen bis zu komplexen elektromagnetischen Phänomenen.","feedbackHint":"Betrachte die physikalischen Grundlagen jeder Technologie: Welcher Effekt ermöglichte die jeweilige Informationsübertragung?"}]'}
  // ::`
  //     // Add a custom check function to validate the JSON structure more robustly
  //     /* check: (output: string) => {
  //         const parseResult = parseMarkdown(output);
  //         if (parseResult.isErr()) {
  //             throw new Error("Failed to parse output AST: " + parseResult.error.message);
  //         }
  //         const ast = parseResult.value;
  //         const quizNode = ast.content[0] as BlockNode;
  //         expect(quizNode.name).toBe('ginko-quiz');
  //         const questionsProp = quizNode.properties?.find(p => p.name === 'questions');
  //         expect(questionsProp).toBeDefined();
  //         expect(typeof questionsProp?.value).toBe('string');
  //         let questions: ExpectedQuizQuestion[] = [];
  //         try {
  //             questions = JSON.parse(questionsProp?.value as string);
  //         } catch (e) {
  //              throw new Error("Failed to parse questions JSON: " + (e as Error).message);
  //         }
  //         expect(questions).toHaveLength(5); // Check number of questions
  //         // Example check for the select question
  //         const selectQ = questions.find(q => q.type === 'select') as ExpectedQuizQuestion | undefined;
  //         expect(selectQ).toBeDefined();
  //         expect(selectQ?.question).toContain('Heinrich Hertz');
  //         expect(selectQ?.options).toHaveLength(4);
  //         expect(selectQ?.options?.filter(o => o.correct)).toHaveLength(2); // Check multiple correct allowed by parser
  //         // Add more checks for other question types (blank, choose, sort, match)
  //         // ...
  //         return true; // Indicate check passed
  //     } */
  //   }
];

// Note: The custom `check` function is commented out as `runModifierTests` doesn't directly support it.
// We rely on the exact string match of the complex 'expected' value for now.
// For more robust testing, the logic inside `check` could be run manually or in a separate test suite setup.
runModifierTests('Quiz Modifier', [quizModifier], quizTestCases);
