export function calculateMoneyExpression(input: string): number | null {
  const text = input.replace(/−/g, "-").replace(/[×x]/g, "*").replace(/÷/g, "/").replace(/[\s,]/g, "");
  if (!text || text.length > 120 || /[^\d.+\-*/()]/.test(text)) return null;
  let index = 0;
  function factor(): number {
    if (text[index] === "+") { index++; return factor(); }
    if (text[index] === "-") { index++; return -factor(); }
    if (text[index] === "(") {
      index++; const value = expression();
      if (text[index++] !== ")") throw new Error("INVALID_EXPRESSION");
      return value;
    }
    const token = text.slice(index).match(/^(?:\d+(?:\.\d*)?|\.\d+)/)?.[0];
    if (!token) throw new Error("INVALID_EXPRESSION");
    index += token.length;
    return Number(token);
  }
  function term(): number {
    let value = factor();
    while (text[index] === "*" || text[index] === "/") {
      const operator = text[index++], next = factor();
      if (operator === "/" && next === 0) throw new Error("DIVIDE_BY_ZERO");
      value = operator === "*" ? value * next : value / next;
    }
    return value;
  }
  function expression(): number {
    let value = term();
    while (text[index] === "+" || text[index] === "-") {
      const operator = text[index++], next = term();
      value = operator === "+" ? value + next : value - next;
    }
    return value;
  }
  try {
    const value = expression();
    if (index !== text.length || !Number.isFinite(value) || value < 0 || value > 100_000_000) return null;
    return Math.round(value);
  } catch { return null; }
}
