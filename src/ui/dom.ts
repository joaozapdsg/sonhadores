/** Atalho para criar elementos: h('div', 'classe', 'texto' | [filhos]) */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = '',
  content?: string | (Node | string)[],
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (typeof content === 'string') el.textContent = content;
  else if (content) el.append(...content);
  return el;
}
