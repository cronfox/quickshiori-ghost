/**
Talk block
A talk block is a block for writing the main text of a dialogue. Talk blocks use a different syntax from function blocks and should be considered separately.

talk Talk() {
  Hello!
}
In a talk block, the behavior of each line in the block is determined by special characters at the beginning of the line. Half-width spaces and tabs at the beginning of a line are ignored until there is another character, to allow for indentation.

No indication at the beginning of a line
If there is no indication of the beginning of a line and text is written directly, the text up to the end of the line will be treated as dialogue. If the text is on the second or subsequent line, \n tags are automatically inserted. You can use variable expansion with { } just like you can in string literals.

talk Test {
  Hi!
}
Jump >
Lines beginning with a greater than sign > are jump instructions. The execution of the dialogue is interrupted there and the function at the jump destination is called.

talk Test {
  >NightTalk: Time.GetNowHour() > 19
  >Talk(40)
}
Fill in the symbol to jump to after the greater than sign >. You can also add optional arguments in parenthesis ( ). You can optionally add a colon : followed by a condition expression. If a condition expression is present, it will attempt to execute the jump instruction only if it evaluates to true.

If the jump destination symbol is not a callable object such as a function, processing continues to the next line without jumping. The same is true if the jump destination has a calling condition and there is no jump destination.

Speaker designation 1:, ::
Lines beginning with a colon or number + colon are speaker designations.

0: \0 will speak
1: \1 will speak
2: \p[2] will speak
: If \0 is in a talking state, switch to \1. Otherwise switch to \0.
If the speaker is not specified at the beginning of the talk block, it will start with \0 as the speaker.
talk UsageExample1 {
  : The sakura side will talk.
  : The kero side will talk.
  0: The sakura side will talk.
  1: The kero side will talk.
  : The sakura side will talk.
}
 
talk UsageExample2 {
  The sakura side will talk.
  : The kero side will talk.
}
Indentation on the right side of : is also ignored, but if you want to start with a space, you can use two colons :: to avoid ignoring the indentation on the right side.

Talk join rules
If there is a specific speaker designation or a scope switching designation at the beginning of a line, "\n\n[half]" is automatically inserted after the scope-switching tag if that scope has been switched to at least once before.

Satori's behavior of automatically adding linebreaks when switching scopes is used as a reference.

This rule applies to each line of a talk block, jump > concatenation of previous and next dialogues, and AddTalk() for strings. It does not apply to simple string concatenation in function blocks.
 */

const DEFAULT_MAX_JUMP_DEPTH = 32;

function joinTemplate(strings, values) {
  let source = '';
  for (let i = 0; i < strings.length; i += 1) {
    source += strings[i];
    if (i < values.length) {
      const value = values[i];
      source += value == null ? '' : String(value);
    }
  }
  return source;
}

function trimLineStart(text) {
  return text.replace(/^[\t ]+/, '');
}

function getScopeTag(scopeId) {
  if (scopeId === '0') {
    return '\\0';
  }
  if (scopeId === '1') {
    return '\\1';
  }
  return `\\p[${scopeId}]`;
}

function parseJumpLine(line) {
  const match = line.match(/^>([^:(\s]+)\s*(?:\((.*)\))?\s*(?::\s*(.+))?$/);
  if (!match) {
    return null;
  }

  const [, target, argsText = '', condition = ''] = match;
  const args = argsText
    ? argsText.split(',').map(arg => arg.trim()).filter(arg => arg.length > 0)
    : [];

  return {
    target,
    args,
    condition: condition.trim(),
  };
}

function evaluateConditionExpression(expression, context, evaluateCondition) {
  if (!expression) {
    return true;
  }

  if (typeof evaluateCondition === 'function') {
    return !!evaluateCondition(expression, context);
  }

  const normalized = expression.toLowerCase();
  if (normalized === 'true' || normalized === '1') {
    return true;
  }
  if (normalized === 'false' || normalized === '0') {
    return false;
  }
  return false;
}

function createRenderState() {
  return {
    script: '',
    switchedScopes: new Set(),
    currentScope: null,
    hasTalkText: false,
  };
}

function switchScope(state, scopeId, withHalfRule) {
  state.script += getScopeTag(scopeId);
  if (withHalfRule && state.switchedScopes.has(scopeId)) {
    state.script += '\\n\\n[half]';
  }
  state.switchedScopes.add(scopeId);
  state.currentScope = scopeId;
}

function renderTalkSource(source, hooks, state, depth) {
  if (depth > hooks.maxJumpDepth) {
    return;
  }

  const lines = String(source).replace(/\r\n/g, '\n').split('\n');
  for (const rawLine of lines) {
    const line = trimLineStart(rawLine);
    if (!line) {
      continue;
    }

    const jump = parseJumpLine(line);
    if (jump) {
      if (!evaluateConditionExpression(jump.condition, hooks.context, hooks.evaluateCondition)) {
        continue;
      }

      const jumped = hooks.onJump(jump.target, jump.args, depth + 1);
      if (jumped) {
        break;
      }
      continue;
    }

    let designatedScope = null;
    let content = null;
    let isDesignation = false;

    if (line.startsWith('::')) {
      designatedScope = state.currentScope === '0' ? '1' : '0';
      content = line.slice(2);
      isDesignation = true;
    } else if (line.startsWith(':')) {
      designatedScope = state.currentScope === '0' ? '1' : '0';
      content = trimLineStart(line.slice(1));
      isDesignation = true;
    } else {
      const numberedMatch = line.match(/^(\d+):(.*)$/);
      if (numberedMatch) {
        designatedScope = numberedMatch[1];
        content = trimLineStart(numberedMatch[2]);
        isDesignation = true;
      }
    }

    if (isDesignation) {
      switchScope(state, designatedScope, true);
      if (content) {
        state.script += content;
        state.hasTalkText = true;
      }
      continue;
    }

    if (state.currentScope == null) {
      switchScope(state, '0', false);
    }

    if (state.hasTalkText) {
      state.script += '\\n';
    }
    state.script += line;
    state.hasTalkText = true;
  }
}

/**
 * aozoraTalk`...{}`
 * A template literal tag function that generates SakuraScript for talking like AOSORA.
 * @param {*} strings
 * @param  {...any} values
 */
export function aozoraTalk(strings, ...values) {
  const state = createRenderState();
  const source = joinTemplate(strings, values);
  renderTalkSource(source, {
    context: null,
    maxJumpDepth: DEFAULT_MAX_JUMP_DEPTH,
    evaluateCondition: null,
    onJump: () => false,
  }, state, 0);
  return state.script;
}

export class AozoraTalkManager {
    #talkList;
  #maxJumpDepth;

  constructor(maxJumpDepth = DEFAULT_MAX_JUMP_DEPTH) {
        this.#talkList = new Map();
    this.#maxJumpDepth = maxJumpDepth;
  }

  setMaxJumpDepth(maxJumpDepth) {
    this.#maxJumpDepth = maxJumpDepth;
    return this;
  }

  setTalk(name, sourceOrHandler) {
    this.#talkList.set(name, sourceOrHandler);
    return this;
  }

  talk(name, strings, ...values) {
    if (!Array.isArray(strings)) {
      throw new TypeError('talk(name, strings, ...values) requires template literal strings.');
    }
    this.#talkList.set(name, joinTemplate(strings, values));
    return this;
  }

  hasTalk(name) {
    return this.#talkList.has(name);
  }

  deleteTalk(name) {
    return this.#talkList.delete(name);
  }

  clear() {
    this.#talkList.clear();
    return this;
  }

  render(name, context = null, options = {}) {
    const state = createRenderState();
    const stack = new Set();
    this.#renderByName(name, context, options, state, stack, 0, []);
    return state.script;
  }

  #renderByName(name, context, options, state, stack, depth, args) {
    if (depth > this.#maxJumpDepth) {
      return false;
    }
    if (stack.has(name)) {
      return false;
    }

    const talk = this.#talkList.get(name);
    if (talk == null) {
      return false;
    }

    if (typeof talk === 'function') {
      const result = talk(context, ...args);
      if (typeof result === 'string') {
        renderTalkSource(result, {
          context,
          maxJumpDepth: this.#maxJumpDepth,
          evaluateCondition: options.evaluateCondition,
          onJump: (target, jumpArgs, nextDepth) => this.#renderByName(target, context, options, state, stack, nextDepth, jumpArgs),
        }, state, depth);
      }
      return true;
    }

    stack.add(name);
    renderTalkSource(talk, {
      context,
      maxJumpDepth: this.#maxJumpDepth,
      evaluateCondition: options.evaluateCondition,
      onJump: (target, jumpArgs, nextDepth) => this.#renderByName(target, context, options, state, stack, nextDepth, jumpArgs),
    }, state, depth);
    stack.delete(name);
    return true;
    }
}