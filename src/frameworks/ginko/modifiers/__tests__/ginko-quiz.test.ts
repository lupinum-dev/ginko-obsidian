import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { quizModifier } from '../quiz-modifier'; // Adjust path to your quiz-modifier.ts

const quizTestCases: ModifierTestCase[] = [
  {
    name: 'simple quiz with select question',
    input: {
      '01': '::quiz(id="simple-quiz")',
      '02': '--select(difficulty="easy")',
      '03': 'What is the capital of France?',
      '04': '- [ ] London',
      '05': '- [x] Paris',
      '06': '- [ ] Berlin',
      '07': '- [ ] Madrid',
      '08': '=> Correct! Paris is the capital of France.',
      '09': '=< Remember that France is in Western Europe.',
      '10': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="simple-quiz" :questions=\'[{"type":"select","difficulty":"easy","question":"What is the capital of France?","options":[{"text":"London","correct":false},{"text":"Paris","correct":true},{"text":"Berlin","correct":false},{"text":"Madrid","correct":false}],"feedback":{"correct":"Correct! Paris is the capital of France.","hint":"Remember that France is in Western Europe."}}]\'}'
    }
  },
  {
    name: 'select question (medium difficulty)',
    input: {
      '01': '::quiz(id="d36a75f7-1")',
      '02': '--select(difficulty="medium")',
      '03': 'Was drückt die logarithmische Darstellung von Signalleistungen in Dezibel (dB) aus?',
      '04': '- [ ] Die absolute Leistung eines Signals in Watt',
      '05': '- [x] Das Verhältnis einer Leistung zu einer Bezugsleistung auf logarithmischer Skala',
      '06': '- [ ] Die Differenz zwischen maximaler und minimaler Signalspannung',
      '07': '- [ ] Die Summe der Signal- und Rauschleistung',
      '08': '=> Korrekt! Dezibel drücken ein Verhältnis von einer gemessenen Leistung zu einer Bezugsleistung logarithmisch aus.',
      '09': '=< Überlege, warum bei sehr großen Dynamikbereichen in der Nachrichtentechnik die logarithmische Darstellung vorteilhaft ist.',
      '10': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="d36a75f7-1" :questions=\'[{"type":"select","difficulty":"medium","question":"Was drückt die logarithmische Darstellung von Signalleistungen in Dezibel (dB) aus?","options":[{"text":"Die absolute Leistung eines Signals in Watt","correct":false},{"text":"Das Verhältnis einer Leistung zu einer Bezugsleistung auf logarithmischer Skala","correct":true},{"text":"Die Differenz zwischen maximaler und minimaler Signalspannung","correct":false},{"text":"Die Summe der Signal- und Rauschleistung","correct":false}],"feedback":{"correct":"Korrekt! Dezibel drücken ein Verhältnis von einer gemessenen Leistung zu einer Bezugsleistung logarithmisch aus.","hint":"Überlege, warum bei sehr großen Dynamikbereichen in der Nachrichtentechnik die logarithmische Darstellung vorteilhaft ist."}}]\'}'
    }
  },
  {
    name: 'select question with LaTeX options (easy difficulty)',
    input: {
      '01': '::quiz(id="d36a75f7-2")',
      '02': '--select(difficulty="easy")',
      '03': 'Welche Formel wird zur Berechnung der Leistung in Dezibel verwendet?',
      '04': '- [x] \\($P[\\text{dB}] = 10 \\cdot \\log_{10}\\left(\\frac{P}{P_0}\\right)$\\)',
      '05': '- [ ] \\($P[\\text{dB}] = \\log_{10}\\left(\\frac{P}{P_0}\\right)$\\)',
      '06': '- [ ] \\($P[\\text{dB}] = 20 \\cdot \\log_{10}\\left(\\frac{P}{P_0}\\right)$\\)',
      '07': '- [ ] \\($P[\\text{dB}] = \\frac{P}{P_0} \\cdot 10$\\)',
      '08': '=> Richtig! Die Leistung in Dezibel wird durch \\($10 \\cdot \\log_{10}\\left(\\frac{P}{P_0}\\right)$\\) bestimmt.',
      '09': '=< Denke daran, dass 1 Bel 10 Dezibel entspricht.',
      '10': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="d36a75f7-2" :questions=\'[{"type":"select","difficulty":"easy","question":"Welche Formel wird zur Berechnung der Leistung in Dezibel verwendet?","options":[{"text":"\\\\($P[\\\\text{dB}] = 10 \\\\cdot \\\\log_{10}\\\\left(\\\\frac{P}{P_0}\\\\right)$\\\\)","correct":true},{"text":"\\\\($P[\\\\text{dB}] = \\\\log_{10}\\\\left(\\\\frac{P}{P_0}\\\\right)$\\\\)","correct":false},{"text":"\\\\($P[\\\\text{dB}] = 20 \\\\cdot \\\\log_{10}\\\\left(\\\\frac{P}{P_0}\\\\right)$\\\\)","correct":false},{"text":"\\\\($P[\\\\text{dB}] = \\\\frac{P}{P_0} \\\\cdot 10$\\\\)","correct":false}],"feedback":{"correct":"Richtig! Die Leistung in Dezibel wird durch \\\\($10 \\\\cdot \\\\log_{10}\\\\left(\\\\frac{P}{P_0}\\\\right)$\\\\) bestimmt.","hint":"Denke daran, dass 1 Bel 10 Dezibel entspricht."}}]\'}'
    }
  },
  {
    name: 'select question (hard difficulty)',
    input: {
      '01': '::quiz(id="d36a75f7-3")',
      '02': '--select(difficulty="hard")',
      '03': 'Welche Aussage trifft auf die Bezugsgrößen dBW und dBm zu?',
      '04': '- [ ] dBW bezieht sich auf eine Bezugsleistung von 1 mW, dBm auf 1 W.',
      '05': '- [x] dBW verwendet 1 W als Bezugsleistung, während dBm 1 mW als Bezugsgröße nutzt.',
      '06': '- [ ] Beide Maßeinheiten verwenden 1 W als Bezugsleistung, unterscheiden sich nur in der Skalierung.',
      '07': '- [ ] dBm ist immer 30 dB kleiner als dBW.',
      '08': '=> Korrekt! dBW und dBm unterscheiden sich dadurch, dass dBW sich auf 1 W und dBm auf 1 mW beziehen.',
      '09': '=< Überlege, wie diese unterschiedlichen Bezugsgrößen in der Messtechnik angewendet werden.',
      '10': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="d36a75f7-3" :questions=\'[{"type":"select","difficulty":"hard","question":"Welche Aussage trifft auf die Bezugsgrößen dBW und dBm zu?","options":[{"text":"dBW bezieht sich auf eine Bezugsleistung von 1 mW, dBm auf 1 W.","correct":false},{"text":"dBW verwendet 1 W als Bezugsleistung, während dBm 1 mW als Bezugsgröße nutzt.","correct":true},{"text":"Beide Maßeinheiten verwenden 1 W als Bezugsleistung, unterscheiden sich nur in der Skalierung.","correct":false},{"text":"dBm ist immer 30 dB kleiner als dBW.","correct":false}],"feedback":{"correct":"Korrekt! dBW und dBm unterscheiden sich dadurch, dass dBW sich auf 1 W und dBm auf 1 mW beziehen.","hint":"Überlege, wie diese unterschiedlichen Bezugsgrößen in der Messtechnik angewendet werden."}}]\'}'
    }
  },
  {
    name: 'select question with simple math in feedback',
    input: {
      '01': '::quiz(id="d36a75f7-4")',
      '02': '--select (difficulty="medium")',
      '03': 'Welcher Begriff beschreibt das Verhältnis der Signalleistung zur Rauschleistung pro 1 Hz Bandbreite?',
      '04': '- [ ] Signal-Rausch-Verhältnis (SNR)',
      '05': '- [x] Normiertes SNR (C/N₀)',
      '06': '=> Sehr gut! Das ist das normierte Signal-Rausch-Verhältnis ist also (C/N₀)mit $N_0$ = Rauschleistung in $1Hz$ Bandbreite.',
      '07': '=< Denke daran, warum für nicht modulierte Signale das SNR nicht sinnvoll definiert werden kann.',
      '08': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="d36a75f7-4" :questions=\'[{"type":"select","difficulty":"medium","question":"Welcher Begriff beschreibt das Verhältnis der Signalleistung zur Rauschleistung pro 1 Hz Bandbreite?","options":[{"text":"Signal-Rausch-Verhältnis (SNR)","correct":false},{"text":"Normiertes SNR (C/N₀)","correct":true}],"feedback":{"correct":"Sehr gut! Das ist das normierte Signal-Rausch-Verhältnis ist also (C/N₀)mit $N_0$ = Rauschleistung in $1Hz$ Bandbreite.","hint":"Denke daran, warum für nicht modulierte Signale das SNR nicht sinnvoll definiert werden kann."}}]\'}'
    }
  },
  {
    name: 'sort question with LaTeX items',
    input: {
      '01': '::quiz(id="d36a75f7-5")',
      '02': '--sort(difficulty="medium")',
      '03': 'Ordne die folgenden Umrechnungsschritte von linearen Leistungsverhältnissen in Dezibel in die richtige Reihenfolge:',
      '04': '1. Berechnung des Leistungsverhältnisses \\( $\\frac{P}{P_0}$ \\)',
      '05': '2. Anwendung des Zehnerlogarithmus: \\( $\\log_{10}\\left(\\frac{P}{P_0}\\right)$ \\)',
      '06': '3. Multiplikation mit 10 zur Ermittlung des dB-Werts',
      '07': '=> Perfekt! Zuerst wird das Verhältnis gebildet, dann der Logarithmus genommen und schließlich mit 10 multipliziert.',
      '08': '=< Überlege, wie diese Umrechnung den großen Dynamikbereich linearer Werte handhabbar macht.',
      '09': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="d36a75f7-5" :questions=\'[{"type":"sort","difficulty":"medium","question":"Ordne die folgenden Umrechnungsschritte von linearen Leistungsverhältnissen in Dezibel in die richtige Reihenfolge:","items":["Berechnung des Leistungsverhältnisses \\\\( $\\\\frac{P}{P_0}$ \\\\)","Anwendung des Zehnerlogarithmus: \\\\( $\\\\log_{10}\\\\left(\\\\frac{P}{P_0}\\\\right)$ \\\\)","Multiplikation mit 10 zur Ermittlung des dB-Werts"],"answers":[{"text":"Berechnung des Leistungsverhältnisses \\\\( $\\\\frac{P}{P_0}$ \\\\)","position":1},{"text":"Anwendung des Zehnerlogarithmus: \\\\( $\\\\log_{10}\\\\left(\\\\frac{P}{P_0}\\\\right)$ \\\\)","position":2},{"text":"Multiplikation mit 10 zur Ermittlung des dB-Werts","position":3}],"feedback":{"correct":"Perfekt! Zuerst wird das Verhältnis gebildet, dann der Logarithmus genommen und schließlich mit 10 multipliziert.","hint":"Überlege, wie diese Umrechnung den großen Dynamikbereich linearer Werte handhabbar macht."}}]\'}'
    }
  },
  {
    name: 'match question',
    input: {
      '01': '::quiz(id="d36a75f7-6")',
      '02': '--match(difficulty="medium")',
      '03': 'Ordne die folgenden dB-Werte den entsprechenden linearen Faktoren zu:',
      '04': '- **0 dB**',
      '05': '    - Faktor: 1',
      '06': '- **10 dB**',
      '07': '    - Faktor: 10',
      '08': '- **20 dB**',
      '09': '    - Faktor: 100',
      '10': '- **30 dB**',
      '11': '    - Faktor: 1000',
      '12': '=> Ausgezeichnet! Diese Umrechnungen zeigen, dass eine Erhöhung um 10 dB eine Verzehnfachung des Leistungsverhältnisses bewirkt.',
      '13': '=< Überlege, wie diese Beziehungen in praktischen Messsituationen genutzt werden.',
      '14': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="d36a75f7-6" :questions=\'[{"type":"match","difficulty":"medium","question":"Ordne die folgenden dB-Werte den entsprechenden linearen Faktoren zu:","pairs":[{"term":{"figure":"**0 dB**"},"definition":{"figure":"Faktor: 1"}},{"term":{"figure":"**10 dB**"},"definition":{"figure":"Faktor: 10"}},{"term":{"figure":"**20 dB**"},"definition":{"figure":"Faktor: 100"}},{"term":{"figure":"**30 dB**"},"definition":{"figure":"Faktor: 1000"}}],"feedback":{"correct":"Ausgezeichnet! Diese Umrechnungen zeigen, dass eine Erhöhung um 10 dB eine Verzehnfachung des Leistungsverhältnisses bewirkt.","hint":"Überlege, wie diese Beziehungen in praktischen Messsituationen genutzt werden."}}]\'}'
    }
  },
  {
    name: 'select question with bold text',
    input: {
      '01': '::quiz(id="d36a75f7-7")',
      '02': '--select(difficulty="medium")',
      '03': 'Was beschreibt das **Signal-Rausch-Verhältnis (SNR)**?',
      '04': '- [ ] Das Verhältnis der Signalbreite zur Rauschbreite',
      '05': '- [ ] Das Verhältnis von Rauschleistung zu Signalleistung',
      '06': '- [x] Das Verhältnis der Signalleistung zur Rauschleistung innerhalb der Signalbandbreite',
      '07': '- [ ] Das Verhältnis der Signalspannung zur Rauschspannung',
      '08': '=> Genau! Das SNR gibt an, wie stark das Nutzsignal im Vergleich zum Rauschen ist, üblicherweise bezogen auf die Signalbandbreite.',
      '09': '=< Überlege, wie ein hohes SNR die Qualität der Informationsübertragung beeinflusst.',
      '10': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="d36a75f7-7" :questions=\'[{"type":"select","difficulty":"medium","question":"Was beschreibt das **Signal-Rausch-Verhältnis (SNR)**?","options":[{"text":"Das Verhältnis der Signalbreite zur Rauschbreite","correct":false},{"text":"Das Verhältnis von Rauschleistung zu Signalleistung","correct":false},{"text":"Das Verhältnis der Signalleistung zur Rauschleistung innerhalb der Signalbandbreite","correct":true},{"text":"Das Verhältnis der Signalspannung zur Rauschspannung","correct":false}],"feedback":{"correct":"Genau! Das SNR gibt an, wie stark das Nutzsignal im Vergleich zum Rauschen ist, üblicherweise bezogen auf die Signalbandbreite.","hint":"Überlege, wie ein hohes SNR die Qualität der Informationsübertragung beeinflusst."}}]\'}'
    }
  },
  {
    name: 'select question with multiple correct answers and LaTeX',
    input: {
      '01': '::quiz(id="d36a75f7-8")',
      '02': '--select(difficulty="medium")',
      '03': 'Welche der Erklärungen, warum das normierte Signal-Rausch-Verhältnis \\( $\\frac{C}{N_0}\\) verwendet wird, trifft zu:',
      '04': '- [x] wenn die Bandbreite des Signals gegen Null geht, bleibt die Signalleistung konstant, während die Rauschleistung gegen Null geht, und das SNR würde gegen $\\infty$ gehen. Um das zu vermeiden, wird die Rauschleistung in der normierten Bandbreite 1Hz beücksichtigt.',
      '05': '- [x] Da wir manchmal die Signalbandbreite nicht kennen, ist es vorteilhaft, die Leistung des unmodulierten Trägersignals heranzuziehen und das Verhältnis zur Rauschleistung pro 1Hz zu bilden.',
      '06': '- [ ] die Rauschleistungsdichte ist annähernd von der Frequenz unabhängig, daher ist es zulässig, die Rauschleistung in 1 Hz Bandbreite für die Berechnung heranzuziehen.',
      '07': '=> Sehr gut! Da ein reiner Sinus keine Bandbreite besitzt, wird \\( $\\frac{C}{N_0}$ \\) verwendet, um das Verhältnis der Signalleistung zur Rauschleistung pro 1 Hz Bandbreite anzugeben.',
      '08': '=< Denke darüber nach, wie dieses normierte Verhältnis in der Praxis die Leistungsfähigkeit eines Kommunikationskanals beschreibt.',
      '09': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="d36a75f7-8" :questions=\'[{"type":"select","difficulty":"medium","question":"Welche der Erklärungen, warum das normierte Signal-Rausch-Verhältnis \\\\( $\\\\frac{C}{N_0}\\\\) verwendet wird, trifft zu:","options":[{"text":"wenn die Bandbreite des Signals gegen Null geht, bleibt die Signalleistung konstant, während die Rauschleistung gegen Null geht, und das SNR würde gegen $\\\\infty$ gehen. Um das zu vermeiden, wird die Rauschleistung in der normierten Bandbreite 1Hz beücksichtigt.","correct":true},{"text":"Da wir manchmal die Signalbandbreite nicht kennen, ist es vorteilhaft, die Leistung des unmodulierten Trägersignals heranzuziehen und das Verhältnis zur Rauschleistung pro 1Hz zu bilden.","correct":true},{"text":"die Rauschleistungsdichte ist annähernd von der Frequenz unabhängig, daher ist es zulässig, die Rauschleistung in 1 Hz Bandbreite für die Berechnung heranzuziehen.","correct":false}],"feedback":{"correct":"Sehr gut! Da ein reiner Sinus keine Bandbreite besitzt, wird \\\\( $\\\\frac{C}{N_0}$ \\\\) verwendet, um das Verhältnis der Signalleistung zur Rauschleistung pro 1 Hz Bandbreite anzugeben.","hint":"Denke darüber nach, wie dieses normierte Verhältnis in der Praxis die Leistungsfähigkeit eines Kommunikationskanals beschreibt."}}]\'}'
    }
  },
  {
    name: 'select question with LaTeX in feedback',
    input: {
      '01': '::quiz(id="d36a75f7-9")',
      '02': '--select(difficulty="hard")',
      '03': 'Wie verändert sich die Rauschleistung, wenn die betrachtete Bandbreite von 100 Hz auf 5 kHz erweitert wird, sofern die Leistungsdichte konstant bleibt?',
      '04': '- [ ] Die Rauschleistung bleibt gleich.',
      '05': '- [ ] Die Rauschleistung verdoppelt sich.',
      '06': '- [x] Die Rauschleistung erhöht sich um den Faktor 50.',
      '07': '- [ ] Die Rauschleistung sinkt um 50%.',
      '08': '=> Korrekt! Da die Rauschleistung proportional zur Bandbreite ist, steigt sie um den Faktor \\($ \\frac{5000}{100} = 50 $\\).',
      '09': '=< Überlege, wie die Bandbreite die Gesamtleistung des Rauschens beeinflusst.',
      '10': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="d36a75f7-9" :questions=\'[{"type":"select","difficulty":"hard","question":"Wie verändert sich die Rauschleistung, wenn die betrachtete Bandbreite von 100 Hz auf 5 kHz erweitert wird, sofern die Leistungsdichte konstant bleibt?","options":[{"text":"Die Rauschleistung bleibt gleich.","correct":false},{"text":"Die Rauschleistung verdoppelt sich.","correct":false},{"text":"Die Rauschleistung erhöht sich um den Faktor 50.","correct":true},{"text":"Die Rauschleistung sinkt um 50%.","correct":false}],"feedback":{"correct":"Korrekt! Da die Rauschleistung proportional zur Bandbreite ist, steigt sie um den Faktor \\\\($ \\\\frac{5000}{100} = 50 $\\\\).","hint":"Überlege, wie die Bandbreite die Gesamtleistung des Rauschens beeinflusst."}}]\'}'
    }
  },
  {
    name: 'select question about units',
    input: {
      '01': '::quiz(id="d36a75f7-10")',
      '02': '--select(difficulty="medium")',
      '03': 'Welcher dB-Wert wird verwendet, um die absolute Leistung eines Signals in Watt anzugeben?',
      '04': '- [ ] dBm',
      '05': '- [x] dBW',
      '06': '- [ ] dBµV',
      '07': '=> Sehr gut! Für die Angabe der absoluten Leistung in Watt verwendet man dBW, wobei 0 dBW 1 W entspricht.',
      '08': '=< Denke daran, wie sich dBW und dBm in Bezug auf ihre Bezugsleistungen unterscheiden.',
      '09': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="d36a75f7-10" :questions=\'[{"type":"select","difficulty":"medium","question":"Welcher dB-Wert wird verwendet, um die absolute Leistung eines Signals in Watt anzugeben?","options":[{"text":"dBm","correct":false},{"text":"dBW","correct":true},{"text":"dBµV","correct":false}],"feedback":{"correct":"Sehr gut! Für die Angabe der absoluten Leistung in Watt verwendet man dBW, wobei 0 dBW 1 W entspricht.","hint":"Denke daran, wie sich dBW und dBm in Bezug auf ihre Bezugsleistungen unterscheiden."}}]\'}'
    }
  },
  {
    name: 'choose question with distractors and multiple blanks',
    input: {
      '01': '::quiz(id="d34c92cd-c1")',
      '02': '--choose(difficulty="medium" options="Ableitung nach der Zeit")',
      '03': 'Die Umwandlung eines analogen Signals in ein digitales Signal erfordert zwei Hauptschritte: ++Abtastung++ (Sampling) und ++Quantisierung++ der Abtastwerte.',
      '04': '=> Sehr gut! Die Abtastung erzeugt zeitdiskrete Signalwerte, während die Quantisierung diese Werte auf diskrete Amplitudenwerte abbildet.',
      '05': '=< Überlege, welche Schritte notwendig sind, um ein kontinuierliches Signal in diskrete Zahlen umzuwandeln.',
      '06': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="d34c92cd-c1" :questions=\'[{"type":"choose","difficulty":"medium","question":"Die Umwandlung eines analogen Signals in ein digitales Signal erfordert zwei Hauptschritte: ++Abtastung++ (Sampling) und ++Quantisierung++ der Abtastwerte.","chooseOptions":"Ableitung nach der Zeit | Abtastung | Quantisierung","feedback":{"correct":"Sehr gut! Die Abtastung erzeugt zeitdiskrete Signalwerte, während die Quantisierung diese Werte auf diskrete Amplitudenwerte abbildet.","hint":"Überlege, welche Schritte notwendig sind, um ein kontinuierliches Signal in diskrete Zahlen umzuwandeln."}}]\'}'
    }
  },
  {
    name: 'choose question where answers are among distractors',
    input: {
      '01': '::quiz(id="d34c92cd-c2")',
      '02': '--choose(difficulty="medium" options="kontinuierlich | diskret | digital | analog")',
      '03': 'Ein Signal mit kontinuierlichen Amplitudenwerten zu diskreten Zeitpunkten wird als zeit ++diskret++ und wert ++kontinuierlich++ bezeichnet.',
      '04': '=> Sehr gut! Ein zeitdiskretes, wertkontinuierliches Signal entsteht typischerweise nach dem Abtastvorgang, aber vor der Quantisierung.',
      '05': '=< Denke an die vier möglichen Kombinationen aus zeit(kontinuierlich/diskret) und wert(kontinuierlich/diskret) bei der Signalklassifikation.',
      '06': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="d34c92cd-c2" :questions=\'[{"type":"choose","difficulty":"medium","question":"Ein Signal mit kontinuierlichen Amplitudenwerten zu diskreten Zeitpunkten wird als zeit ++diskret++ und wert ++kontinuierlich++ bezeichnet.","chooseOptions":"kontinuierlich | diskret | digital | analog","feedback":{"correct":"Sehr gut! Ein zeitdiskretes, wertkontinuierliches Signal entsteht typischerweise nach dem Abtastvorgang, aber vor der Quantisierung.","hint":"Denke an die vier möglichen Kombinationen aus zeit(kontinuierlich/diskret) und wert(kontinuierlich/diskret) bei der Signalklassifikation."}}]\'}'
    }
  },
  {
    name: 'choose question with LaTeX in options and answer',
    input: {
      '01': '::quiz(id="c10092c0-c1")',
      '02': '--choose(difficulty="medium" options="$\\infty$ | 10")',
      '03': 'Für den **Dirac-Impuls** \\( $\\delta(t-\\tau)$ \\) gilt:  $\\int_{-\\infty}^{\\infty} \\delta(t-\\tau) \\, dt$ =  ++1++',
      '04': '=> Sehr gut! Obwohl der Impuls unendlich schmal und hoch ist, bleibt seine Gesamtfläche gleich ++1++.',
      '05': '=< Überlege, wie diese Eigenschaft des Dirac-Impulses in der Signalverarbeitung genutzt wird.',
      '06': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="c10092c0-c1" :questions=\'[{"type":"choose","difficulty":"medium","question":"Für den **Dirac-Impuls** \\\\( $\\\\delta(t-\\\\tau)$ \\\\) gilt:  $\\\\int_{-\\\\infty}^{\\\\infty} \\\\delta(t-\\\\tau) \\\\, dt$ =  ++1++","chooseOptions":"$\\\\infty$ | 10 | 1","feedback":{"correct":"Sehr gut! Obwohl der Impuls unendlich schmal und hoch ist, bleibt seine Gesamtfläche gleich ++1++.","hint":"Überlege, wie diese Eigenschaft des Dirac-Impulses in der Signalverarbeitung genutzt wird."}}]\'}'
      // Note: The feedback in expected still has ++1++. If it should also be processed, the feedback parsing needs adjustment.
      // For now, assuming only the main question text's ++placeholders++ are processed for chooseOptions and question text modification.
    }
  },
  {
    name: 'choose question without explicit dash-element options',
    input: {
      '01': '::quiz(id="c10092c0-c2")',
      '02': '--choose(difficulty="medium")', // No options property here
      '03': 'Welches der folgenden Signale wird oft als idealer mathematischer Impuls betrachtet? Die Antwort ist ++Dirac-Impuls++ .',
      '04': '=> Sehr gut! Der Dirac-Impuls wird als idealer Impuls betrachtet, da seine Fläche 1 ist, obwohl er unendlich schmal und hoch ist.',
      '05': '=< Überlege, wie der Dirac-Impuls als Grundlage für die Impulsantwort von Systemen dient.',
      '06': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="c10092c0-c2" :questions=\'[{"type":"choose","difficulty":"medium","question":"Welches der folgenden Signale wird oft als idealer mathematischer Impuls betrachtet? Die Antwort ist ++Dirac-Impuls++ .","chooseOptions":"Dirac-Impuls","feedback":{"correct":"Sehr gut! Der Dirac-Impuls wird als idealer Impuls betrachtet, da seine Fläche 1 ist, obwohl er unendlich schmal und hoch ist.","hint":"Überlege, wie der Dirac-Impuls als Grundlage für die Impulsantwort von Systemen dient."}}]\'}'
    }
  },
  // --- Blank Type Test Cases ---
  {
    name: 'blank question with placeholders',
    input: {
      '01': '::quiz(id="blank-1")',
      '02': '--blank(difficulty="medium")',
      '03': 'Die Umwandlung eines analogen Signals in ein digitales Signal erfordert zwei Hauptschritte: ++Abtastung++ (Sampling) und ++Quantisierung++ der Abtastwerte.',
      '04': '=> Sehr gut! Abtastung und Quantisierung sind korrekt.',
      '05': '=< Denken Sie an die Reihenfolge.',
      '06': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="blank-1" :questions=\'[{"type":"blank","difficulty":"medium","question":"Die Umwandlung eines analogen Signals in ein digitales Signal erfordert zwei Hauptschritte: ++Abtastung++ (Sampling) und ++Quantisierung++ der Abtastwerte.","feedback":{"correct":"Sehr gut! Abtastung und Quantisierung sind korrekt.","hint":"Denken Sie an die Reihenfolge."}}]\'}'
    }
  },
  {
    name: 'blank question with LaTeX and placeholders',
    input: {
      '01': '::quiz(id="blank-latex")',
      '02': '--blank(difficulty="hard")',
      '03': 'Der Wert von \\($\\pi$\\) ist ungefähr ++3.14159++. Eine andere wichtige Konstante ist \\($e$\\), etwa ++2.71828++.',
      '04': '=> Korrekt.',
      '05': '=< Mathematik Grundlagen.',
      '06': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="blank-latex" :questions=\'[{"type":"blank","difficulty":"hard","question":"Der Wert von \\\\($\\\\pi$\\\\) ist ungefähr ++3.14159++. Eine andere wichtige Konstante ist \\\\($e$\\\\), etwa ++2.71828++.","feedback":{"correct":"Korrekt.","hint":"Mathematik Grundlagen."}}]\'}'
    }
  },

  // --- More Diverse Test Cases for Existing Types ---
  {
    name: 'quiz with multiple different question types',
    input: {
      '01': '::quiz(id="multi-type")',
      '02': '--select(difficulty="easy")',
      '03': 'Is water wet?',
      '04': '- [x] Yes',
      '05': '- [ ] No',
      '06': '=> Indeed.',
      '07': '--sort(difficulty="hard")',
      '08': 'Order: 1, 2, 3',
      '09': '1. Alpha',
      '10': '2. Beta',
      '11': '3. Gamma',
      '12': '=> Alphabetical!',
      '13': '--match(difficulty="medium")',
      '14': 'Match animals to sounds:',
      '15': '- **Dog**',
      '16': '  - Woof',
      '17': '- **Cat**',
      '18': '  - Meow',
      '19': '=> Sounds right.',
      '20': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="multi-type" :questions=\'[{"type":"select","difficulty":"easy","question":"Is water wet?","options":[{"text":"Yes","correct":true},{"text":"No","correct":false}],"feedback":{"correct":"Indeed.","hint":""}},{"type":"sort","difficulty":"hard","question":"Order: 1, 2, 3","items":["Alpha","Beta","Gamma"],"answers":[{"text":"Alpha","position":1},{"text":"Beta","position":2},{"text":"Gamma","position":3}],"feedback":{"correct":"Alphabetical!","hint":""}},{"type":"match","difficulty":"medium","question":"Match animals to sounds:","pairs":[{"term":{"figure":"**Dog**"},"definition":{"figure":"Woof"}},{"term":{"figure":"**Cat**"},"definition":{"figure":"Meow"}}],"feedback":{"correct":"Sounds right.","hint":""}}]\'}'
    }
  },
  {
    name: 'select question with no correct answer marked (should default to all false or handle gracefully)',
    input: {
      '01': '::quiz(id="select-no-correct")',
      '02': '--select', // Default difficulty medium
      '03': 'Which is a primary color?',
      '04': '- [ ] Green',
      '05': '- [ ] Orange',
      '06': '=> Red, Yellow, Blue are primaries.',
      '07': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="select-no-correct" :questions=\'[{"type":"select","difficulty":"medium","question":"Which is a primary color?","options":[{"text":"Green","correct":false},{"text":"Orange","correct":false}],"feedback":{"correct":"Red, Yellow, Blue are primaries.","hint":""}}]\'}'
    }
  },
  {
    name: 'sort question with items containing markdown (bold, italic)',
    input: {
      '01': '::quiz(id="sort-markdown")',
      '02': '--sort(difficulty="easy")',
      '03': 'Sort these steps:',
      '04': '1. *First* step',
      '05': '2. **Second** and more important step',
      '06': '3. Third `step`',
      '07': '=> Good order.',
      '08': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="sort-markdown" :questions=\'[{"type":"sort","difficulty":"easy","question":"Sort these steps:","items":["*First* step","**Second** and more important step","Third `step`"],"answers":[{"text":"*First* step","position":1},{"text":"**Second** and more important step","position":2},{"text":"Third `step`","position":3}],"feedback":{"correct":"Good order.","hint":""}}]\'}'
    }
  },
  {
    name: 'match question with one pair only',
    input: {
      '01': '::quiz(id="match-single")',
      '02': '--match(difficulty="easy")',
      '03': 'Match the capital:',
      '04': '- **Germany**',
      '05': '  - Berlin',
      '06': '=> Correct!',
      '07': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="match-single" :questions=\'[{"type":"match","difficulty":"easy","question":"Match the capital:","pairs":[{"term":{"figure":"**Germany**"},"definition":{"figure":"Berlin"}}],"feedback":{"correct":"Correct!","hint":""}}]\'}'
    }
  },
  {
    name: 'choose question with special characters in options and answers',
    input: {
      '01': '::quiz(id="choose-special-chars")',
      '02': '--choose(difficulty="medium" options="A&B | C@D")',
      '03': 'The answer is ++E*F++ or perhaps ++G#H++.',
      '04': '=> Yes!',
      '05': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="choose-special-chars" :questions=\'[{"type":"choose","difficulty":"medium","question":"The answer is ++E*F++ or perhaps ++G#H++.","chooseOptions":"A&B | C@D | E*F | G#H","feedback":{"correct":"Yes!","hint":""}}]\'}'
    }
  },
  {
    name: 'quiz with empty feedback strings',
    input: {
      '01': '::quiz(id="empty-feedback")',
      '02': '--select',
      '03': 'Question without explicit feedback cues.',
      '04': '- [x] Option A',
      '05': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="empty-feedback" :questions=\'[{"type":"select","difficulty":"medium","question":"Question without explicit feedback cues.","options":[{"text":"Option A","correct":true}],"feedback":{"correct":"","hint":""}}]\'}'
    }
  },
  {
    name: 'quiz with only a hint feedback',
    input: {
      '01': '::quiz(id="only-hint")',
      '02': '--blank',
      '03': 'Fill this: ++...++',
      '04': '=< This is just a hint.',
      '05': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="only-hint" :questions=\'[{"type":"blank","difficulty":"medium","question":"Fill this: ++...++","feedback":{"correct":"","hint":"This is just a hint."}}]\'}'
    }
  },
  {
    name: 'comprehensive quiz with all question types',
    input: {
      '01': '::quiz(id="all-types-quiz")',
      '02': '--select(difficulty="easy")',
      '03': 'What is 2+2?',
      '04': '- [ ] 3',
      '05': '- [x] 4',
      '06': '- [ ] 5',
      '07': '=> Correct, 4 it is!',
      '08': '--sort(difficulty="medium")',
      '09': 'Order these letters:',
      '10': '1. C',
      '11': '2. A',
      '12': '3. B',
      '13': '=> Not alphabetical, but if you say so.',
      '14': '--match(difficulty="hard")',
      '15': 'Match countries to capitals:',
      '16': '- **France**',
      '17': '  - Paris',
      '18': '- **Germany**',
      '19': '  - Berlin',
      '20': '=> Well matched!',
      '21': '--choose(difficulty="easy" options="red | green | blue")',
      '22': 'The sky is ++blue++. Grass is ++green++.',
      '23': '=> Colors are fun!',
      '24': '--blank(difficulty="medium")',
      '25': 'The sun rises in the ++East++.',
      '26': '=> Good geography!',
      '27': '::'
    },
    expected: {
      '01':
        ':ginko-quiz{id="all-types-quiz" :questions=\'[' +
        '{"type":"select","difficulty":"easy","question":"What is 2+2?","options":[{"text":"3","correct":false},{"text":"4","correct":true},{"text":"5","correct":false}],"feedback":{"correct":"Correct, 4 it is!","hint":""}},{"type":"sort","difficulty":"medium","question":"Order these letters:","items":["C","A","B"],"answers":[{"text":"C","position":1},{"text":"A","position":2},{"text":"B","position":3}],"feedback":{"correct":"Not alphabetical, but if you say so.","hint":""}},{"type":"match","difficulty":"hard","question":"Match countries to capitals:","pairs":[{"term":{"figure":"**France**"},"definition":{"figure":"Paris"}},{"term":{"figure":"**Germany**"},"definition":{"figure":"Berlin"}}],"feedback":{"correct":"Well matched!","hint":""}},{"type":"choose","difficulty":"easy","question":"The sky is ++blue++. Grass is ++green++.","chooseOptions":"red | green | blue","feedback":{"correct":"Colors are fun!","hint":""}},{"type":"blank","difficulty":"medium","question":"The sun rises in the ++East++.","feedback":{"correct":"Good geography!","hint":""}}' +
        "]'}"
    }
  },
  {
    name: 'complex multi-question quiz with LaTeX and markdown',
    input: {
      '01': '::quiz(id="d36a75f7")',
      '02': '--select(difficulty="easy")',
      '03': 'Welche Formel wird zur Berechnung der Leistung in Dezibel verwendet?',
      '04': '- [x] \\($P[\\text{dB}] = 10 \\cdot \\log_{10}\\left(\\frac{P}{P_0}\\right)$\\)',
      '05': '- [ ] \\($P[\\text{dB}] = \\log_{10}\\left(\\frac{P}{P_0}\\right)$\\)',
      '06': '- [ ] \\($P[\\text{dB}] = 20 \\cdot \\log_{10}\\left(\\frac{P}{P_0}\\right)$\\)',
      '07': '- [ ] \\($P[\\text{dB}] = \\frac{P}{P_0} \\cdot 10$\\)',
      '08': '=> Richtig! Die Leistung in Dezibel wird durch \\($10 \\cdot \\log_{10}\\left(\\frac{P}{P_0}\\right)$\\) bestimmt.',
      '09': '=< Denke daran, dass 1 Bel 10 Dezibel entspricht.',
      '10': '--select (difficulty="medium")',
      '11': 'Welcher Begriff beschreibt das Verhältnis der Signalleistung zur Rauschleistung pro 1 Hz Bandbreite?',
      '12': '- [ ] Signal-Rausch-Verhältnis (SNR)',
      '13': '- [x] Normiertes SNR (C/N₀)',
      '14': '=> Sehr gut! Das ist das normierte Signal-Rausch-Verhältnis ist also (C/N₀)mit $N_0$ = Rauschleistung in $1Hz$ Bandbreite.',
      '15': '=< Denke daran, warum für nicht modulierte Signale das SNR nicht sinnvoll definiert werden kann.',
      '16': '--sort(difficulty="medium")',
      '17': 'Ordne die folgenden Umrechnungsschritte von linearen Leistungsverhältnissen in Dezibel in die richtige Reihenfolge:',
      '18': '1. Berechnung des Leistungsverhältnisses \\( $\\frac{P}{P_0}$ \\)',
      '19': '2. Anwendung des Zehnerlogarithmus: \\( $\\log_{10}\\left(\\frac{P}{P_0}\\right)$ \\)',
      '20': '3. Multiplikation mit 10 zur Ermittlung des dB-Werts',
      '21': '=> Perfekt! Zuerst wird das Verhältnis gebildet, dann der Logarithmus genommen und schließlich mit 10 multipliziert.',
      '22': '=< Überlege, wie diese Umrechnung den großen Dynamikbereich linearer Werte handhabbar macht.',
      '23': '--match(difficulty="medium")',
      '24': 'Ordne die folgenden dB-Werte den entsprechenden linearen Faktoren zu:',
      '25': '- **0 dB**',
      '26': '    - Faktor: 1',
      '27': '- **10 dB**',
      '28': '    - Faktor: 10',
      '29': '- **20 dB**',
      '30': '    - Faktor: 100',
      '31': '- **30 dB**',
      '32': '    - Faktor: 1000',
      '33': '=> Ausgezeichnet! Diese Umrechnungen zeigen, dass eine Erhöhung um 10 dB eine Verzehnfachung des Leistungsverhältnisses bewirkt.',
      '34': '=< Überlege, wie diese Beziehungen in praktischen Messsituationen genutzt werden.',
      '35': '--select(difficulty="medium")',
      '36': 'Welche der Erklärungen, warum das normierte Signal-Rausch-Verhältnis \\( $\\frac{C}{N_0}$\\) verwendet wird, trifft zu:',
      '37': '- [x] wenn die Bandbreite des Signals gegen Null geht, bleibt die Signalleistung konstant, während die Rauschleistung gegen Null geht, und das SNR würde gegen $\\infty$ gehen. Um das zu vermeiden, wird die Rauschleistung in der normierten Bandbreite 1Hz beücksichtigt.',
      '38': '- [x] Da wir manchmal die Signalbandbreite nicht kennen, ist es vorteilhaft, die Leistung des unmodulierten Trägersignals heranzuziehen und das Verhältnis zur Rauschleistung pro 1Hz zu bilden.',
      '39': '- [ ] die Rauschleistungsdichte ist annähernd von der Frequenz unabhängig, daher ist es zulässig, die Rauschleistung in 1 Hz Bandbreite für die Berechnung heranzuziehen.',
      '40': '=> Sehr gut! Da ein reiner Sinus keine Bandbreite besitzt, wird \\( $\\frac{C}{N_0}$ \\) verwendet, um das Verhältnis der Signalleistung zur Rauschleistung pro 1 Hz Bandbreite anzugeben.',
      '41': '=< Denke darüber nach, wie dieses normierte Verhältnis in der Praxis die Leistungsfähigkeit eines Kommunikationskanals beschreibt.',
      '42': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="d36a75f7" :questions=\'[{"type":"select","difficulty":"easy","question":"Welche Formel wird zur Berechnung der Leistung in Dezibel verwendet?","options":[{"text":"\\\\($P[\\\\text{dB}] = 10 \\\\cdot \\\\log_{10}\\\\left(\\\\frac{P}{P_0}\\\\right)$\\\\)","correct":true},{"text":"\\\\($P[\\\\text{dB}] = \\\\log_{10}\\\\left(\\\\frac{P}{P_0}\\\\right)$\\\\)","correct":false},{"text":"\\\\($P[\\\\text{dB}] = 20 \\\\cdot \\\\log_{10}\\\\left(\\\\frac{P}{P_0}\\\\right)$\\\\)","correct":false},{"text":"\\\\($P[\\\\text{dB}] = \\\\frac{P}{P_0} \\\\cdot 10$\\\\)","correct":false}],"feedback":{"correct":"Richtig! Die Leistung in Dezibel wird durch \\\\($10 \\\\cdot \\\\log_{10}\\\\left(\\\\frac{P}{P_0}\\\\right)$\\\\) bestimmt.","hint":"Denke daran, dass 1 Bel 10 Dezibel entspricht."}},{"type":"select","difficulty":"medium","question":"Welcher Begriff beschreibt das Verhältnis der Signalleistung zur Rauschleistung pro 1 Hz Bandbreite?","options":[{"text":"Signal-Rausch-Verhältnis (SNR)","correct":false},{"text":"Normiertes SNR (C/N₀)","correct":true}],"feedback":{"correct":"Sehr gut! Das ist das normierte Signal-Rausch-Verhältnis ist also (C/N₀)mit $N_0$ = Rauschleistung in $1Hz$ Bandbreite.","hint":"Denke daran, warum für nicht modulierte Signale das SNR nicht sinnvoll definiert werden kann."}},{"type":"sort","difficulty":"medium","question":"Ordne die folgenden Umrechnungsschritte von linearen Leistungsverhältnissen in Dezibel in die richtige Reihenfolge:","items":["Berechnung des Leistungsverhältnisses \\\\( $\\\\frac{P}{P_0}$ \\\\)","Anwendung des Zehnerlogarithmus: \\\\( $\\\\log_{10}\\\\left(\\\\frac{P}{P_0}\\\\right)$ \\\\)","Multiplikation mit 10 zur Ermittlung des dB-Werts"],"answers":[{"text":"Berechnung des Leistungsverhältnisses \\\\( $\\\\frac{P}{P_0}$ \\\\)","position":1},{"text":"Anwendung des Zehnerlogarithmus: \\\\( $\\\\log_{10}\\\\left(\\\\frac{P}{P_0}\\\\right)$ \\\\)","position":2},{"text":"Multiplikation mit 10 zur Ermittlung des dB-Werts","position":3}],"feedback":{"correct":"Perfekt! Zuerst wird das Verhältnis gebildet, dann der Logarithmus genommen und schließlich mit 10 multipliziert.","hint":"Überlege, wie diese Umrechnung den großen Dynamikbereich linearer Werte handhabbar macht."}},{"type":"match","difficulty":"medium","question":"Ordne die folgenden dB-Werte den entsprechenden linearen Faktoren zu:","pairs":[{"term":{"figure":"**0 dB**"},"definition":{"figure":"Faktor: 1"}},{"term":{"figure":"**10 dB**"},"definition":{"figure":"Faktor: 10"}},{"term":{"figure":"**20 dB**"},"definition":{"figure":"Faktor: 100"}},{"term":{"figure":"**30 dB**"},"definition":{"figure":"Faktor: 1000"}}],"feedback":{"correct":"Ausgezeichnet! Diese Umrechnungen zeigen, dass eine Erhöhung um 10 dB eine Verzehnfachung des Leistungsverhältnisses bewirkt.","hint":"Überlege, wie diese Beziehungen in praktischen Messsituationen genutzt werden."}},{"type":"select","difficulty":"medium","question":"Welche der Erklärungen, warum das normierte Signal-Rausch-Verhältnis \\\\( $\\\\frac{C}{N_0}$\\\\) verwendet wird, trifft zu:","options":[{"text":"wenn die Bandbreite des Signals gegen Null geht, bleibt die Signalleistung konstant, während die Rauschleistung gegen Null geht, und das SNR würde gegen $\\\\infty$ gehen. Um das zu vermeiden, wird die Rauschleistung in der normierten Bandbreite 1Hz beücksichtigt.","correct":true},{"text":"Da wir manchmal die Signalbandbreite nicht kennen, ist es vorteilhaft, die Leistung des unmodulierten Trägersignals heranzuziehen und das Verhältnis zur Rauschleistung pro 1Hz zu bilden.","correct":true},{"text":"die Rauschleistungsdichte ist annähernd von der Frequenz unabhängig, daher ist es zulässig, die Rauschleistung in 1 Hz Bandbreite für die Berechnung heranzuziehen.","correct":false}],"feedback":{"correct":"Sehr gut! Da ein reiner Sinus keine Bandbreite besitzt, wird \\\\( $\\\\frac{C}{N_0}$ \\\\) verwendet, um das Verhältnis der Signalleistung zur Rauschleistung pro 1 Hz Bandbreite anzugeben.","hint":"Denke darüber nach, wie dieses normierte Verhältnis in der Praxis die Leistungsfähigkeit eines Kommunikationskanals beschreibt."}}]\'}'
    }
  },
  {
    name: 'match question with markdown table format',
    input: {
      '01': '::quiz(id="match-table-quiz")',
      '02': '--match(difficulty="medium")',
      '03': '| This is the question for the table match |         |',
      '04': '| -------------------- | ------- |',
      '05': '| Item 1               | Match 1 |',
      '06': '| Item 2               | Match 2 |',
      '07': '| Item 3 with `inline_code` | Match 3 with *markdown* |',
      '08': '| Item 4               |         |',
      '09': '=> Table matched correctly!',
      '10': '=< Hint for table.',
      '11': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="match-table-quiz" :questions=\'[{"type":"match","difficulty":"medium","question":"This is the question for the table match","pairs":[{"term":{"figure":"Item 1"},"definition":{"figure":"Match 1"}},{"term":{"figure":"Item 2"},"definition":{"figure":"Match 2"}},{"term":{"figure":"Item 3 with `inline_code`"},"definition":{"figure":"Match 3 with *markdown*"}},{"term":{"figure":"Item 4"},"definition":{"figure":""}}],"feedback":{"correct":"Table matched correctly!","hint":"Hint for table."}}]\'}'
    }
  },
  {
    name: 'match question with plain text list items',
    input: {
      '01': '::quiz(id="match-plain-list")',
      '02': '--match(difficulty="medium")',
      '03': 'Ordne diese **Signalparameter** ihren *korrekten Definitionen* zu:',
      '04': '- Amplitude',
      '05': '  - Die maximale Auslenkung des Signals von seinem Mittelwert',
      '06': '* Frequenz',
      '07': '  * Die Anzahl der vollständigen Schwingungen pro Sekunde, gemessen in Hertz',
      '08': '- Phase',
      '09': '    - Die Position innerhalb eines Schwingungszyklus zu einem bestimmten Zeitpunkt',
      '10': '* Periodendauer',
      '11': '\t* Die Zeit, die für einen vollständigen Schwingungszyklus benötigt wird',
      '12': '- Wellenlänge',
      '13': '    - Der Abstand zwischen zwei aufeinanderfolgenden Punkten gleicher Phase einer Welle.',
      '14': '=> Ausgezeichnet! Das Verständnis dieser grundlegenden Parameter ist essentiell für die Analyse und Verarbeitung von Signalen.',
      '15': '=< Überlege, wie jeder dieser Parameter eine Sinusschwingung charakterisiert und wie sie mathematisch zusammenhängen.',
      '16': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="match-plain-list" :questions=\'[{"type":"match","difficulty":"medium","question":"Ordne diese **Signalparameter** ihren *korrekten Definitionen* zu:","pairs":[{"term":{"figure":"Amplitude"},"definition":{"figure":"Die maximale Auslenkung des Signals von seinem Mittelwert"}},{"term":{"figure":"Frequenz"},"definition":{"figure":"Die Anzahl der vollständigen Schwingungen pro Sekunde, gemessen in Hertz"}},{"term":{"figure":"Phase"},"definition":{"figure":"Die Position innerhalb eines Schwingungszyklus zu einem bestimmten Zeitpunkt"}},{"term":{"figure":"Periodendauer"},"definition":{"figure":"Die Zeit, die für einen vollständigen Schwingungszyklus benötigt wird"}},{"term":{"figure":"Wellenlänge"},"definition":{"figure":"Der Abstand zwischen zwei aufeinanderfolgenden Punkten gleicher Phase einer Welle."}}],"feedback":{"correct":"Ausgezeichnet! Das Verständnis dieser grundlegenden Parameter ist essentiell für die Analyse und Verarbeitung von Signalen.","hint":"Überlege, wie jeder dieser Parameter eine Sinusschwingung charakterisiert und wie sie mathematisch zusammenhängen."}}]\'}'
    }
  },
  {
    name: 'match question with LaTeX items (verify escaping)',
    input: {
      '01': '::quiz(id="match-latex-escape")',
      '02': '--match(difficulty="hard")',
      '03': 'Ordne die folgenden **Mathematischen Darstellungen** den Signaltypen zu:',
      '04': '- \\($u(t) = U_0 \\cos(\\omega_0 t + \\varphi_0)$ \\)',
      '05': '    - Deterministisches, sinusförmiges Signal',
      '06': '- \\( $s[n]$ \\) (eine Abtastreihe)',
      '07': '    - Zeitdiskretes digitales Signal',
      '08': '=> Sehr gut! Die kontinuierliche Funktion \\( $u(t)$ \\) beschreibt ein analoges, deterministisches Signal, während \\( $s[n]$ \\) ein diskretes Signal repräsentiert.',
      '09': '=< Überlege, wie die kontinuierliche Darstellung in digitale Signale überführt wird.',
      '10': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="match-latex-escape" :questions=\'[{"type":"match","difficulty":"hard","question":"Ordne die folgenden **Mathematischen Darstellungen** den Signaltypen zu:","pairs":[{"term":{"figure":"\\\\($u(t) = U_0 \\\\cos(\\\\omega_0 t + \\\\varphi_0)$ \\\\)"},"definition":{"figure":"Deterministisches, sinusförmiges Signal"}},{"term":{"figure":"\\\\( $s[n]$ \\\\) (eine Abtastreihe)"},"definition":{"figure":"Zeitdiskretes digitales Signal"}}],"feedback":{"correct":"Sehr gut! Die kontinuierliche Funktion \\\\( $u(t)$ \\\\) beschreibt ein analoges, deterministisches Signal, während \\\\( $s[n]$ \\\\) ein diskretes Signal repräsentiert.","hint":"Überlege, wie die kontinuierliche Darstellung in digitale Signale überführt wird."}}]\'}'
    }
  },
  {
    name: 'sort question with numbered items (verify number stripping)',
    input: {
      '01': '::quiz(id="sort-number-strip")',
      '02': '--sort(difficulty="hard")',
      '03': 'Ordne die folgenden **Schritte** in einem typischen *Signalübertragungssystem* in die richtige Reihenfolge:',
      '04': '5. Signalquelle erzeugt ein Basisbandsignal',
      '05': '6. Signalkonditionierung und -vorverarbeitung ',
      '06': '7. Modulation auf einen Träger',
      '07': '8. Übertragung über den Kanal',
      '08': '9. Empfang und Demodulation',
      '09': '10. Signalrekonstruktion und Nachverarbeitung',
      '10': '=> Perfekt! Diese Reihenfolge stellt den grundlegenden Ablauf der Signalübertragung dar, von der Quelle bis zum Empfänger.',
      '11': '=< Überlege, welche Schritte für die Signalübertragung notwendig sind und in welcher logischen Reihenfolge sie erfolgen müssen.',
      '12': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="sort-number-strip" :questions=\'[{"type":"sort","difficulty":"hard","question":"Ordne die folgenden **Schritte** in einem typischen *Signalübertragungssystem* in die richtige Reihenfolge:","items":["Signalquelle erzeugt ein Basisbandsignal","Signalkonditionierung und -vorverarbeitung","Modulation auf einen Träger","Übertragung über den Kanal","Empfang und Demodulation","Signalrekonstruktion und Nachverarbeitung"],"answers":[{"text":"Signalquelle erzeugt ein Basisbandsignal","position":5},{"text":"Signalkonditionierung und -vorverarbeitung","position":6},{"text":"Modulation auf einen Träger","position":7},{"text":"Übertragung über den Kanal","position":8},{"text":"Empfang und Demodulation","position":9},{"text":"Signalrekonstruktion und Nachverarbeitung","position":10}],"feedback":{"correct":"Perfekt! Diese Reihenfolge stellt den grundlegenden Ablauf der Signalübertragung dar, von der Quelle bis zum Empfänger.","hint":"Überlege, welche Schritte für die Signalübertragung notwendig sind und in welcher logischen Reihenfolge sie erfolgen müssen."}}]\'}'
    }
  },
  {
    name: 'select question with apostrophe (verify entity conversion)',
    input: {
      '01': '::quiz(id="select-apostrophe")',
      '02': '--select',
      '03': "What is the circulator's function?",
      '04': '- [x] It directs signals.',
      '05': '- [ ] It amplifies signals.',
      '06': "=> That's right!",
      '07': "=< Think about the signal's path.",
      '08': '::'
    },
    expected: {
      '01': ':ginko-quiz{id="select-apostrophe" :questions=\'[{"type":"select","difficulty":"medium","question":"What is the circulator&apos;s function?","options":[{"text":"It directs signals.","correct":true},{"text":"It amplifies signals.","correct":false}],"feedback":{"correct":"That&apos;s right!","hint":"Think about the signal&apos;s path."}}]\'}'
    }
  }
];

runModifierTests('Quiz Modifier', [quizModifier], quizTestCases);
