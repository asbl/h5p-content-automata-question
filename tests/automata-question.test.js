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
