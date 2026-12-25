import type {
  ASTNode,
  BlockNode,
  DashElementNode,
  InlineCodeNode,
  TextNode
} from '@core/content-conversion/ast-types';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';

// --- Configuration ---

// --- Utility Functions ---

/**
 * Prepares a string for JSON embedding.
 * Initial simple version - may need refinement for complex LaTeX.
 * @param text The string to process.
 * @returns The processed string, or an empty string if input is not a string.
 */
function prepareStringForJson(text: string): string {
  if (typeof text !== 'string') return '';
  // 1. Replace single backslashes with double backslashes
  // 2. Replace single apostrophes with &apos; HTML entity
  return text.replace(/\\/g, '\\').replace(/'/g, '&apos;');
}

// --- Interfaces ---
interface QuizQuestion {
  type: string;
  difficulty: string;
  question: string;
  options?: Array<{ text: string; correct: boolean }>;
  items?: Array<string>;
  answers?: Array<{ text: string; position: number }>;
  pairs?: Array<{ term: { figure: string }; definition: { figure: string } }>;
  chooseOptions?: string;
  feedback: {
    correct: string;
    hint: string;
  };
}

interface CurrentQuestionState {
  type: string;
  difficulty: string;
  questionText: string;
  selectOptions: Array<{ text: string; correct: boolean }>;
  sortItems: Array<{ text: string; originalPosition: number }>;
  matchPairs: Array<{
    term: { figure: string };
    definition: { figure: string };
  }>;
  chooseDistractorOptions: string;
  chooseExtractedAnswers: string[];
  correctFeedback: string;
  hintFeedback: string;
  expectingMatchDefinitionForTerm?: string;
  parsingMatchTable?: boolean;
}

// --- Modifier Implementation ---
export class QuizModifier implements Modifier {
  name = 'QuizModifier';
  priority = 100;

  canHandle(node: ASTNode): boolean {
    return node.type === 'block' && node.name === 'quiz';
  }

  transform(node: ASTNode, _context: ModifierContext): ASTNode {
    if (!this.canHandle(node)) return node;
    const blockNode = node as BlockNode;
    const quizId =
      blockNode.properties?.find((prop) => prop.name === 'id')?.value || '';
    const questions = this.parseQuizQuestionsFromBlock(blockNode);
    const questionsJson = JSON.stringify(questions);

    return {
      type: 'document',
      content: [
        {
          type: 'text',
          content: `:ginko-quiz{id="${quizId}" :questions='${questionsJson}'}`
        }
      ]
    };
  }

  private createNewQuestionState(
    type: string,
    difficulty: string,
    chooseDistractorOpts = ''
  ): CurrentQuestionState {
    return {
      type,
      difficulty,
      questionText: '',
      selectOptions: [],
      sortItems: [],
      matchPairs: [],
      chooseDistractorOptions: chooseDistractorOpts,
      chooseExtractedAnswers: [],
      correctFeedback: '',
      hintFeedback: '',
      expectingMatchDefinitionForTerm: undefined,
      parsingMatchTable: undefined
    };
  }

  private parseQuizQuestionsFromBlock(blockNode: BlockNode): QuizQuestion[] {
    const questions: QuizQuestion[] = [];
    if (!blockNode.content || !Array.isArray(blockNode.content)) {
      return questions;
    }

    let currentState: CurrentQuestionState | null = null;

    for (let i = 0; i < blockNode.content.length; i++) {
      const itemNode = blockNode.content[i];

      if (itemNode.type === 'dash-element') {
        if (currentState) {
          questions.push(this.finalizeQuestion(currentState));
        }
        const dashElement = itemNode as DashElementNode;
        const qType = dashElement.name;
        const difficultyProp = dashElement.properties?.find(
          (p) => p.name === 'difficulty'
        );
        const difficulty = difficultyProp
          ? String(difficultyProp.value)
          : 'medium';
        let chooseDistractorOpts = '';
        if (qType === 'choose') {
          const optsProp = dashElement.properties?.find(
            (p) => p.name === 'options'
          );
          chooseDistractorOpts = optsProp ? String(optsProp.value) : '';
        }
        currentState = this.createNewQuestionState(
          qType,
          difficulty,
          chooseDistractorOpts
        );
      } else if (
        currentState &&
        (itemNode.type === 'text' || itemNode.type === 'inline-code')
      ) {
        const { fullText: reconstructedLineContent, consumedNodes } =
          this.extractFullItemText(blockNode.content, i);

        if (consumedNodes === 0) {
          continue;
        }

        const rawContent = reconstructedLineContent;

        if (!currentState.questionText) {
          this.setQuestionText(rawContent, currentState);
        } else {
          this.processQuestionDetailLine(rawContent, currentState);
        }
        i += consumedNodes - 1; // Advance main loop counter
      }
    }

    if (currentState) {
      // Finalize the last question
      questions.push(this.finalizeQuestion(currentState));
    }
    return questions;
  }

  private setQuestionText(
    rawContent: string,
    currentState: CurrentQuestionState
  ): void {
    const trimmedContent = rawContent.trim();
    // Reset modes for a new question's text part
    currentState.parsingMatchTable = undefined;
    currentState.expectingMatchDefinitionForTerm = undefined;

    if (currentState.type === 'choose') {
      const chooseAnswerRegex = /\+\+([^\+]+)\+\+/g;
      currentState.chooseExtractedAnswers = [];
      let match;
      // Extract answers but don't modify the original text yet
      while ((match = chooseAnswerRegex.exec(trimmedContent)) !== null) {
        currentState.chooseExtractedAnswers.push(
          prepareStringForJson(match[1].trim())
        );
      }
      // Keep the original text with ++ markers for the question field
      currentState.questionText = prepareStringForJson(trimmedContent);
    } else if (currentState.type === 'blank') {
      // Blank questions keep the ++ markers in the final text
      currentState.questionText = prepareStringForJson(trimmedContent);
    } else if (
      currentState.type === 'match' &&
      trimmedContent.startsWith('|') &&
      trimmedContent.includes('|', 1)
    ) {
      const parts = trimmedContent
        .slice(1, trimmedContent.endsWith('|') ? -1 : undefined)
        .split('|')
        .map((p) => p.trim());
      currentState.questionText = prepareStringForJson(parts[0] || '');
      // Note: parsingMatchTable is still undefined; next line (separator) will set it.
    } else {
      currentState.questionText = prepareStringForJson(trimmedContent);
    }
  }

  private processQuestionDetailLine(
    rawContent: string,
    currentState: CurrentQuestionState
  ): void {
    const trimmedContent = rawContent.trim();

    // Feedback lines take precedence and end any special parsing modes for match questions
    if (trimmedContent.startsWith('=>')) {
      currentState.correctFeedback = prepareStringForJson(
        trimmedContent.replace(/^=>\s*/, '')
      );
      this.resetMatchParsingModesToFalse(currentState);
      return;
    }
    if (trimmedContent.startsWith('=<')) {
      currentState.hintFeedback = prepareStringForJson(
        trimmedContent.replace(/^=<\s*/, '')
      );
      this.resetMatchParsingModesToFalse(currentState);
      return;
    }

    // Type-specific processing
    switch (currentState.type) {
      case 'select':
        this.parseSelectOption(trimmedContent, currentState);
        break;
      case 'sort':
        this.parseSortItem(trimmedContent, currentState);
        break;
      case 'match':
        this.parseMatchItem(rawContent, trimmedContent, currentState);
        break;
      default:
        // If no specific parsing applied for other types, ensure match modes are reset.
        this.resetMatchParsingModesToFalse(currentState);
        break;
    }
  }

  private resetMatchParsingModesToFalse(
    currentState: CurrentQuestionState
  ): void {
    currentState.parsingMatchTable = false;
    currentState.expectingMatchDefinitionForTerm = undefined;
  }

  private parseSelectOption(
    trimmedContent: string,
    currentState: CurrentQuestionState
  ): void {
    if (trimmedContent.startsWith('- [')) {
      this.resetMatchParsingModesToFalse(currentState); // Select option implies not in match modes
      const isCorrect = trimmedContent.includes('- [x]');
      const optionText = prepareStringForJson(
        trimmedContent.replace(/- \[[ x]\]\s*/, '').trim()
      );
      currentState.selectOptions.push({ text: optionText, correct: isCorrect });
    }
  }

  private parseSortItem(
    trimmedContent: string,
    currentState: CurrentQuestionState
  ): void {
    // Match number, dot, space, then capture number and the rest of the text
    const sortItemMatch = trimmedContent.match(/^(\d+)\.\s*(.*)$/);
    if (sortItemMatch) {
      this.resetMatchParsingModesToFalse(currentState);
      const originalNumStr = sortItemMatch[1];
      const itemTextStr = sortItemMatch[2];

      if (typeof itemTextStr === 'string') {
        const originalPosition = Number.parseInt(originalNumStr, 10);
        if (!isNaN(originalPosition)) {
          const itemText = prepareStringForJson(itemTextStr.trim());
          // Push object with text and original position
          currentState.sortItems.push({ text: itemText, originalPosition });
        } else {
          // Handle cases where the number isn't valid? Log warning?
        }
      }
    } else {
      // Handle cases where a line within a sort block doesn't match the number pattern
      // Maybe log a warning or decide if it should be treated as part of the previous item?
      // For now, we ignore lines that don't strictly match the "N. text" format.
    }
  }

  private parseMatchItem(
    rawContent: string,
    trimmedContent: string,
    currentState: CurrentQuestionState
  ): void {
    // Phase 1: Detect start of a table (separator line)
    if (
      currentState.parsingMatchTable === undefined &&
      trimmedContent.startsWith('|') &&
      trimmedContent.includes('---') &&
      trimmedContent.includes('|', trimmedContent.indexOf('|') + 1)
    ) {
      currentState.parsingMatchTable = true;
      currentState.expectingMatchDefinitionForTerm = undefined; // Table mode overrides list mode
      return; // Consumed the separator line
    }

    // Phase 2: Parse table rows if in table mode
    if (currentState.parsingMatchTable === true) {
      if (trimmedContent.startsWith('|')) {
        const parts = trimmedContent
          .slice(1, trimmedContent.endsWith('|') ? -1 : undefined)
          .split('|')
          .map((p) => p.trim());
        if (parts.length >= 2) {
          const term = prepareStringForJson(parts[0]);
          const definition = prepareStringForJson(parts[1]);
          if (term && !/^-+$/.test(term)) {
            // Avoid adding separator lines as terms
            currentState.matchPairs.push({
              term: { figure: term },
              definition: { figure: definition || '' }
            });
          }
        } else {
          // Not a valid table data row (e.g. malformed), exit table mode
          currentState.parsingMatchTable = false;
        }
      } else {
        // Line doesn't start with '|', so table ends
        currentState.parsingMatchTable = false;
      }
    }

    // Phase 3: Parse list-based items if NOT in table mode (or table mode just ended)
    if (currentState.parsingMatchTable !== true) {
      if (trimmedContent === '') {
        // If the line is empty after trimming, do nothing.
        // This prevents an empty line from clearing a pending term.
        return; // Explicitly return to avoid falling into other conditions
      }

      // Check for a definition for an existing term first
      // Use rawContent to check for indentation pattern (spaces/tabs) followed by - or *
      if (
        currentState.expectingMatchDefinitionForTerm &&
        /^\s+[-\*] /.test(rawContent)
      ) {
        // Extract from rawContent, remove leading space/tab and list marker, then trim
        const definitionFigure = prepareStringForJson(
          rawContent.replace(/^\s*[-\*] /, '').trim()
        );
        currentState.matchPairs.push({
          term: { figure: currentState.expectingMatchDefinitionForTerm },
          definition: { figure: definitionFigure }
        });
        currentState.expectingMatchDefinitionForTerm = undefined; // Consumed
      }
      // Check for a new term starting with - or *
      // This uses trimmedContent as it's simpler and less dependent on exact leading whitespace counts
      else if (
        trimmedContent.startsWith('- ') ||
        trimmedContent.startsWith('* ')
      ) {
        // It's a new term.
        // If a previous term was expecting a definition, that definition was not found on the next line,
        // so the previous term is now considered complete (even if without a definition part).
        // This new line starts a new term.
        // Remove the leading - or * marker before saving
        currentState.expectingMatchDefinitionForTerm = prepareStringForJson(
          trimmedContent.replace(/^[-\*] /, '').trim()
        );
      } else {
        // Line is not empty, not a definition for a pending term, and not a new term.
        // This means any pending term expecting a definition did not find one.
        currentState.expectingMatchDefinitionForTerm = undefined;
      }
    }
  }

  private extractFullItemText(
    blockContent: ASTNode[],
    startIndex: number
  ): { fullText: string; consumedNodes: number } {
    if (startIndex >= blockContent.length) {
      return { fullText: '', consumedNodes: 0 };
    }

    const firstNodeOnLine = blockContent[startIndex];
    if (
      firstNodeOnLine.type !== 'text' &&
      firstNodeOnLine.type !== 'inline-code'
    ) {
      return { fullText: '', consumedNodes: 0 };
    }

    let fullText = '';
    let consumedNodes = 0;
    const baseLineNumber = firstNodeOnLine.position?.start.line;

    for (let k = startIndex; k < blockContent.length; k++) {
      const currentNode = blockContent[k];
      if (currentNode.position?.start.line !== baseLineNumber) {
        break;
      }
      if (currentNode.type === 'text') {
        fullText += (currentNode as TextNode).content as string;
        consumedNodes++;
      } else if (currentNode.type === 'inline-code') {
        fullText += `\`${(currentNode as InlineCodeNode).content}\``;
        consumedNodes++;
      } else {
        break;
      }
    }
    return { fullText, consumedNodes };
  }

  private finalizeQuestion(state: CurrentQuestionState): QuizQuestion {
    const feedback = {
      correct: state.correctFeedback,
      hint: state.hintFeedback
    };
    const questionObject: Partial<QuizQuestion> = {
      type: state.type,
      difficulty: state.difficulty,
      question: state.questionText
    };

    switch (state.type) {
      case 'select':
        if (state.selectOptions.length > 0)
          questionObject.options = state.selectOptions;
        break;
      case 'sort':
        if (state.sortItems.length > 0) {
          // Extract just the text for the 'items' array
          questionObject.items = state.sortItems.map((item) => item.text);
          // Use the stored original position for the 'answers' array
          questionObject.answers = state.sortItems.map((item) => ({
            text: item.text,
            position: item.originalPosition
          }));
        }
        break;
      case 'match':
        if (state.matchPairs.length > 0)
          questionObject.pairs = state.matchPairs;
        break;
      case 'choose':
        const allChooseOptionsSet = new Set<string>();
        if (state.chooseDistractorOptions) {
          state.chooseDistractorOptions
            .split('|')
            .forEach((opt) =>
              allChooseOptionsSet.add(prepareStringForJson(opt.trim()))
            );
        }
        state.chooseExtractedAnswers.forEach((ans) =>
          allChooseOptionsSet.add(ans)
        );
        const chooseOptionsString = Array.from(allChooseOptionsSet).join(' | ');
        if (chooseOptionsString)
          questionObject.chooseOptions = chooseOptionsString;
        break;
      case 'blank':
        // No specific properties for 'blank'
        break;
    }
    questionObject.feedback = feedback; // Add feedback last for all types
    return questionObject as QuizQuestion;
  }
}

export const quizModifier = new QuizModifier();
