import { describe, expect, it, vi } from 'vitest';

import AutomataQuestion from '../src/scripts/automata-question';
import AutomataQuestionContainer from '../src/scripts/container/automata-question-container';

describe('AutomataQuestion', () => {
  it('normalizes container options and uses the automata container', () => {
    const question = new AutomataQuestion({
      contentType: 'text_and_ide',
      editorSettings: {
        automatonType: 'nfa',
        startingCode: '{"type":"nfa","alphabet":["a"],"states":[],"transitions":[]}',
        manualInput: 'a',
      },
      advancedOptions: {
        showConsole: true,
        enableSaveLoadButtons: false,
      },
      gradingSettings: {
        gradingMethod: 'byTestCases',
        testCases: [{ input: 'a', expectedAccepted: true }],
      },
    }, 1, {});

    expect(question.getContainerClass()).toBe(AutomataQuestionContainer);
    expect(question.getCodingLanguage()).toBe('automata');
    expect(question.hasCheckButton).toBe(true);
    expect(question.hasRunButton).toBe(true);
    expect(question.getCodeContainerOptions()).toMatchObject({
      automatonType: 'nfa',
      manualInput: 'a',
      downloadFilename: 'automaton.json',
    });
  });

  it('accepts the Parsons grading method without a run button', () => {
    const question = new AutomataQuestion({
      contentType: 'text_only',
      gradingSettings: {
        gradingMethod: 'parsons',
        parsons: {
          lines: [
            { code: 'q0 -> q1 : a' },
            { code: 'q1 -> q0 : b' },
          ],
        },
      },
    }, 1, {});

    expect(question.gradingMethod).toBe('parsons');
    expect(question.hasCheckButton).toBe(true);
    expect(question.hasRunButton).toBe(false);
  });

  it('grades current container models with AutomataTestRunner', async () => {
    const question = new AutomataQuestion({
      contentType: 'text_and_ide',
      editorSettings: {},
      gradingSettings: {
        gradingMethod: 'byTestCases',
        testCases: [
          { input: '', expectedAccepted: true },
          { input: 'a', expectedAccepted: false },
        ],
      },
    }, 1, {});

    question.codeContainer = {
      getAutomataModel: () => ({
        type: 'dfa',
        alphabet: ['a'],
        states: [
          { id: 'even', label: 'even', initial: true, accepting: true },
          { id: 'odd', label: 'odd', initial: false, accepting: false },
        ],
        transitions: [
          { id: 'a0', from: 'even', to: 'odd', symbols: ['a'] },
          { id: 'a1', from: 'odd', to: 'even', symbols: ['a'] },
        ],
      }),
      renderTestResults: (rows) => {
        question.renderedRows = rows;
      },
      getCode: () => '{}',
    };

    await question.checkAction();

    expect(question.getScore()).toBe(2);
    expect(question.renderedRows).toHaveLength(2);
  });

  it('unlocks hints after the first wrong automaton submission', async () => {
    const question = new AutomataQuestion({
      contentType: 'text_and_ide',
      editorSettings: {},
      gradingSettings: {
        gradingMethod: 'byTestCases',
        testCases: [{ input: 'a', expectedAccepted: true }],
      },
      hintSettings: {
        enableHints: true,
        hints: ['Check the accepting state.'],
      },
    }, 1, {});

    question.codeContainer = {
      getAutomataModel: () => ({
        type: 'dfa',
        alphabet: ['a'],
        states: [
          { id: 'start', label: 'start', initial: true, accepting: false },
        ],
        transitions: [],
      }),
      renderTestResults: vi.fn(),
      getCode: () => '{}',
    };

    expect(question.hintCascade.isAvailable()).toBe(false);

    await question.checkAction();

    expect(question.getScore()).toBe(0);
    expect(question.hintCascade.isAvailable()).toBe(true);
  });

  it('keeps hints locked after a correct automaton submission', async () => {
    const question = new AutomataQuestion({
      contentType: 'text_and_ide',
      editorSettings: {},
      gradingSettings: {
        gradingMethod: 'byTestCases',
        testCases: [{ input: '', expectedAccepted: true }],
      },
      hintSettings: {
        enableHints: true,
        hints: ['Check the accepting state.'],
      },
    }, 1, {});

    question.codeContainer = {
      getAutomataModel: () => ({
        type: 'dfa',
        alphabet: ['a'],
        states: [
          { id: 'start', label: 'start', initial: true, accepting: true },
        ],
        transitions: [],
      }),
      renderTestResults: vi.fn(),
      getCode: () => '{}',
    };

    await question.checkAction();

    expect(question.isTaskSolved()).toBe(true);
    expect(question.hintCascade.isAvailable()).toBe(false);
    expect(question.failedChecks).toBe(0);
  });

  it('adds a reset button for tasks without grading', () => {
    const question = new AutomataQuestion({
      contentType: 'text_and_ide',
      editorSettings: {},
    }, 1, {});
    question.addResetButton = vi.fn();
    question.addButtons = vi.fn();

    question.renderButtonsAndTestCases();

    expect(question.addResetButton).toHaveBeenCalledTimes(1);
    expect(question.addButtons).not.toHaveBeenCalled();
  });

  it('resets the automata editor to its authored initial model', () => {
    const question = new AutomataQuestion({ contentType: 'text_and_ide' }, 1, {});
    const initialModel = { type: 'dfa', alphabet: ['a'], states: [], transitions: [] };
    const container = {
      getInitialModel: vi.fn(() => initialModel),
      setCode: vi.fn(),
    };

    question.resetCodeContainer(container, '');

    expect(container.setCode).toHaveBeenCalledWith(initialModel);
  });

  it('discards previous grading results on reset', () => {
    const question = new AutomataQuestion({ contentType: 'text_and_ide' }, 1, {});
    question.lastGrade = { score: 1, passed: true };
    question.passed = true;
    question.codeContainer = {
      clearRunOutput: vi.fn(),
      renderTestResults: vi.fn(),
    };

    question.resetTask();

    expect(question.getScore()).toBe(0);
    expect(question.passed).toBe(false);
    expect(question.codeContainer.clearRunOutput).toHaveBeenCalledTimes(1);
    expect(question.codeContainer.renderTestResults).toHaveBeenCalledWith([]);
  });
});

describe('AutomataQuestion deadline', () => {
  const create = (gradingMethod) => new AutomataQuestion({
    contentType: 'text_and_ide',
    editorSettings: {},
    gradingSettings: { gradingMethod, testCases: [] },
  }, 1, {});

  it('needs a separate notice only for graded tasks', () => {
    expect(create('byTestCases').needsDeadlineNotice()).toBe(true);
    expect(create('please_choose').needsDeadlineNotice()).toBe(false);
  });

  it.each([[false, 2], [true, 1]])('scores a full solution, late=%s, with %d points', (late, score) => {
    const question = create('byTestCases');
    question.isLateSubmission = () => late;
    question.lastGrade = { score: 1 };

    expect(question.getScore()).toBe(score);
  });

  it('offers the deadline field in the grading settings', async () => {
    const { default: semantics } = await import('../semantics.json');
    const grading = semantics.find((field) => field.name === 'gradingSettings');

    expect(grading.fields.map((field) => field.name)).toContain('dueDateGroup');
  });
});
