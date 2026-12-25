// Safe, deterministic, zero-dependency YAML subset parser for trusted local policy files.
// Supports: nested mappings, sequences of scalars/mappings, comments, quoted strings, numbers, booleans, null.
// Rejects: tab indentation, anchors/aliases, custom tags, and malformed structures.

function stripInlineComment(line) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === "\\" && inDouble) {
      i += 1;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (ch === "#" && !inSingle && !inDouble && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
  }
  return line;
}

function unescapeDoubleQuoted(str) {
  return str.replace(/\\(["\\/bfnrt])/g, (_match, code) => {
    switch (code) {
      case '"': return '"';
      case "\\": return "\\";
      case "/": return "/";
      case "b": return "\b";
      case "f": return "\f";
      case "n": return "\n";
      case "r": return "\r";
      case "t": return "\t";
      default: return code;
    }
  });
}

function parseScalar(raw) {
  const value = raw.trim();
  if (value === "" || value === "null" || value === "~") return null;
  if (value === "true") return true;
  if (value === "false") return false;
  if (/^[&*!]/.test(value)) {
    throw new Error(`Unsupported YAML feature (anchors/aliases/tags): ${value}`);
  }
  if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
    return unescapeDoubleQuoted(value.slice(1, -1));
  }
  if (value.startsWith("'") && value.endsWith("'") && value.length >= 2) {
    return value.slice(1, -1).replace(/''/g, "'");
  }
  if (/^-?\d+$/.test(value)) {
    const num = Number.parseInt(value, 10);
    if (Number.isSafeInteger(num)) return num;
  }
  if (/^-?\d+\.\d+$/.test(value)) {
    return Number.parseFloat(value);
  }
  if (value === "[]") return [];
  if (value === "{}") return {};
  return value;
}

function splitKeyValue(text, lineNumber) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "\\" && inDouble) {
      i += 1;
      continue;
    }
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === ":" && !inSingle && !inDouble) {
      const next = text[i + 1];
      if (next === undefined || next === " ") {
        const key = text.slice(0, i).trim();
        if (!key) throw new Error(`Empty YAML key at line ${lineNumber}`);
        return { key, rest: text.slice(i + 1).trim() };
      }
    }
  }
  return null;
}

function tokenizeLines(source) {
  const rawLines = String(source).replace(/\r\n/g, "\n").split("\n");
  const tokens = [];
  for (let i = 0; i < rawLines.length; i += 1) {
    const raw = rawLines[i];
    const withoutComment = stripInlineComment(raw);
    if (!withoutComment.trim()) continue;
    const leadingSpaces = withoutComment.match(/^ */)[0].length;
    if (withoutComment[leadingSpaces] === "\t") {
      throw new Error(`Tab indentation is not allowed in YAML (line ${i + 1})`);
    }
    tokens.push({
      lineNumber: i + 1,
      indent: leadingSpaces,
      text: withoutComment.slice(leadingSpaces).trimEnd(),
    });
  }
  return tokens;
}

function parseBlock(tokens, state, expectedIndent) {
  if (state.index >= tokens.length) return {};
  const first = tokens[state.index];
  if (first.indent < expectedIndent) return {};
  if (first.text.startsWith("- ") || first.text === "-") {
    return parseSequence(tokens, state, first.indent);
  }
  return parseMapping(tokens, state, first.indent);
}

function parseSequence(tokens, state, seqIndent) {
  const list = [];
  while (state.index < tokens.length) {
    const tok = tokens[state.index];
    if (tok.indent < seqIndent) break;
    if (tok.indent > seqIndent) {
      throw new Error(`Unexpected indentation in YAML sequence at line ${tok.lineNumber}`);
    }
    if (!(tok.text.startsWith("- ") || tok.text === "-")) break;

    const afterDash = tok.text === "-" ? "" : tok.text.slice(2);
    state.index += 1;

    if (!afterDash.trim()) {
      const next = tokens[state.index];
      if (!next || next.indent <= seqIndent) {
        list.push(null);
      } else {
        list.push(parseBlock(tokens, state, next.indent));
      }
      continue;
    }

    const kv = splitKeyValue(afterDash, tok.lineNumber);
    if (kv && !/^["']/.test(afterDash.trim())) {
      const obj = {};
      const itemContentIndent = seqIndent + 2;
      if (kv.rest === "") {
        const next = tokens[state.index];
        obj[kv.key] = next && next.indent > seqIndent
          ? parseBlock(tokens, state, next.indent)
          : null;
      } else {
        obj[kv.key] = parseScalar(kv.rest);
      }
      while (state.index < tokens.length) {
        const next = tokens[state.index];
        if (next.indent < itemContentIndent) break;
        if (next.indent > itemContentIndent) {
          throw new Error(`Unexpected indentation in YAML sequence mapping at line ${next.lineNumber}`);
        }
        if (next.text.startsWith("- ") || next.text === "-") break;
        const innerKv = splitKeyValue(next.text, next.lineNumber);
        if (!innerKv) {
          throw new Error(`Invalid YAML mapping entry at line ${next.lineNumber}`);
        }
        state.index += 1;
        if (innerKv.rest === "") {
          const child = tokens[state.index];
          obj[innerKv.key] = child && child.indent > itemContentIndent
            ? parseBlock(tokens, state, child.indent)
            : null;
        } else {
          obj[innerKv.key] = parseScalar(innerKv.rest);
        }
      }
      list.push(obj);
      continue;
    }

    list.push(parseScalar(afterDash));
  }
  return list;
}

function parseMapping(tokens, state, mapIndent) {
  const map = {};
  while (state.index < tokens.length) {
    const tok = tokens[state.index];
    if (tok.indent < mapIndent) break;
    if (tok.indent > mapIndent) {
      throw new Error(`Unexpected indentation in YAML mapping at line ${tok.lineNumber}`);
    }
    if (tok.text.startsWith("- ") || tok.text === "-") break;
    const kv = splitKeyValue(tok.text, tok.lineNumber);
    if (!kv) {
      throw new Error(`Invalid YAML mapping line at line ${tok.lineNumber}: ${tok.text}`);
    }
    state.index += 1;
    if (kv.rest === "") {
      const next = tokens[state.index];
      map[kv.key] = next && next.indent > mapIndent
        ? parseBlock(tokens, state, next.indent)
        : null;
    } else {
      map[kv.key] = parseScalar(kv.rest);
    }
  }
  return map;
}

export function parseYaml(source) {
  const tokens = tokenizeLines(source);
  if (tokens.length === 0) return {};
  const state = { index: 0 };
  const result = parseBlock(tokens, state, tokens[0].indent);
  if (state.index < tokens.length) {
    const leftover = tokens[state.index];
    throw new Error(`Unexpected trailing YAML content at line ${leftover.lineNumber}`);
  }
  return result;
}
