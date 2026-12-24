export interface MarginCalcResult {
  expression: string;
  value: number;
  formatted: string;
}

const NUMBER_WORDS = /,/g;

function normalizeMathSpeech(raw: string): string {
  return raw
    .trim()
    .replace(/[=?]+$/, '')
    .replace(/\b(?:what is|what's|calculate|compute|solve|eval)\b/gi, '')
    .replace(/\b(?:times|multiplied by)\b/gi, '*')
    .replace(/\b(?:divided by|over)\b/gi, '/')
    .replace(/\bplus\b/gi, '+')
    .replace(/\bminus\b/gi, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(NUMBER_WORDS, '')
    .trim();
}

/**
 * Safe recursive-descent arithmetic evaluator (zero eval / Function).
 * Supports +, -, *, /, ^, parentheses, decimals, and unary minus.
 */
function evalArithmetic(expr: string): number | null {
  const tokens = expr.match(/\d+(?:\.\d+)?|\.\d+|[()+\-*/^]/g);
  if (!tokens || tokens.join('') !== expr.replace(/\s+/g, '')) return null;
  let pos = 0;

  const parseExpr = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (pos < tokens.length && (tokens[pos] === '+' || tokens[pos] === '-')) {
      const op = tokens[pos++];
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number | null => {
    let left = parsePower();
    if (left === null) return null;
    while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/')) {
      const op = tokens[pos++];
      const right = parsePower();
      if (right === null) return null;
      if (op === '/' && right === 0) return null;
      left = op === '*' ? left * right : left / right;
    }
    return left;
  };

  const parsePower = (): number | null => {
    const base = parseUnary();
    if (base === null) return null;
    if (pos < tokens.length && tokens[pos] === '^') {
      pos++;
      const exp = parsePower();
      if (exp === null) return null;
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number | null => {
    if (tokens[pos] === '+') {
      pos++;
      return parseUnary();
    }
    if (tokens[pos] === '-') {
      pos++;
      const v = parseUnary();
      return v === null ? null : -v;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number | null => {
    const tok = tokens[pos];
    if (!tok) return null;
    if (tok === '(') {
      pos++;
      const inner = parseExpr();
      if (inner === null || tokens[pos] !== ')') return null;
      pos++;
      return inner;
    }
    const n = Number(tok);
    if (!Number.isFinite(n)) return null;
    pos++;
    return n;
  };

  const result = parseExpr();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) return null;
  return result;
}

export function formatCalcNumber(n: number): string {
  const rounded = Math.abs(n) >= 1e9 ? n.toExponential(3) : Number(n.toFixed(6));
  if (typeof rounded === 'string') return rounded;
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 4 });
}

/**
 * Evaluates explicit math phrases or trailing equations ending in "=".
 * Never triggers on ordinary prose numbers.
 */
export function evaluateMarginMath(raw: string, requireEqualsOrKeyword = false): MarginCalcResult | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const hasKeyword = /^(?:what is|what's|calculate|compute|solve)\b/i.test(trimmed);
  const hasTrailingEquals = /=\s*$/.test(trimmed);

  if (requireEqualsOrKeyword && !hasKeyword && !hasTrailingEquals) {
    // Allow direct "15% of 4200", "20% off 150", or "100 + 18%" without requiring keyword
    if (
      !/^\s*\d+(?:\.\d+)?\s*%\s*(?:of|off)\s*[\d,]+(?:\.\d+)?\s*$/i.test(trimmed) &&
      !/^\s*[\d,]+(?:\.\d+)?\s*[+-]\s*\d+(?:\.\d+)?\s*%\s*$/.test(trimmed)
    ) {
      return null;
    }
  }

  const normalized = normalizeMathSpeech(trimmed);
  if (!normalized) return null;

  // Percentage helpers: "15% of 4200", "20% off 150", "100 + 18%"
  const pctOf = normalized.match(/^(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)$/i);
  if (pctOf) {
    const value = (Number(pctOf[1]) / 100) * Number(pctOf[2]);
    if (!Number.isFinite(value)) return null;
    return { expression: `${pctOf[1]}% of ${pctOf[2]}`, value, formatted: formatCalcNumber(value) };
  }

  const pctOff = normalized.match(/^(\d+(?:\.\d+)?)\s*%\s*off\s*(\d+(?:\.\d+)?)$/i);
  if (pctOff) {
    const base = Number(pctOff[2]);
    const value = base - (Number(pctOff[1]) / 100) * base;
    if (!Number.isFinite(value)) return null;
    return { expression: `${pctOff[1]}% off ${pctOff[2]}`, value, formatted: formatCalcNumber(value) };
  }

  const addPct = normalized.match(/^(\d+(?:\.\d+)?)\s*([+-])\s*(\d+(?:\.\d+)?)\s*%$/);
  if (addPct) {
    const base = Number(addPct[1]);
    const delta = (Number(addPct[3]) / 100) * base;
    const value = addPct[2] === '+' ? base + delta : base - delta;
    if (!Number.isFinite(value)) return null;
    return { expression: normalized, value, formatted: formatCalcNumber(value) };
  }

  // Require at least one binary operator so standalone "404=" doesn't fire noisily.
  if (!/[+\-*/^]/.test(normalized.slice(1))) return null;
  const value = evalArithmetic(normalized);
  if (value === null) return null;
  return { expression: normalized, value, formatted: formatCalcNumber(value) };
}

/**
 * Inspects the end of a typed paragraph for a trailing equation like "240 * 1.18 =".
 */
export function detectInlineMarginCalc(blockText: string): MarginCalcResult | null {
  const lastLine = blockText.split('\n').pop() ?? '';
  const m = lastLine.match(/(\d[\d,\s.+\-*/^()%]*=\s*)$/);
  if (!m) return null;
  return evaluateMarginMath(m[1], true);
}
