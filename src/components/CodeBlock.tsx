import type { ReactNode } from 'react';
import type { CodeLang } from '../game/types';

const KW: Record<CodeLang, Set<string>> = {
  javascript: new Set('const let var function return for if else while of in new true false null undefined class this'.split(' ')),
  python: new Set('def return for in if else elif while import from True False None and or not lambda yield class with as'.split(' ')),
};
const BUILTINS = new Set('console log print len range sum next zip max min sorted push splice map sort Promise resolve then setTimeout cache'.split(' '));

/** Minimal tokenizer: comments, strings, numbers, keywords, built-ins and decorators. Output is React text, never innerHTML. */
function highlight(src: string, lang: CodeLang): ReactNode[] {
  const re =
    lang === 'python'
      ? /(#.*$)|("(?:\\.|[^"])*"|'(?:\\.|[^'])*')|(@\w+)|(\b\d+\b)|([A-Za-z_]\w*)/gm
      : /(\/\/.*$)|("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|`(?:\\.|[^`])*`)|((?!))|(\b\d+\b)|([A-Za-z_$][\w$]*)/gm;
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(src))) {
    if (m.index > last) out.push(src.slice(last, m.index));
    const [tok, comment, str, deco, num, ident] = m;
    let cls = '';
    if (comment) cls = 'tok-com';
    else if (str) cls = 'tok-str';
    else if (deco) cls = 'tok-kw';
    else if (num) cls = 'tok-num';
    else if (ident && KW[lang].has(ident)) cls = 'tok-kw';
    else if (ident && BUILTINS.has(ident)) cls = 'tok-fn';
    out.push(cls ? <span key={k++} className={cls}>{tok}</span> : tok);
    last = m.index + tok.length;
  }
  if (last < src.length) out.push(src.slice(last));
  return out;
}

export function CodeBlock({ source, lang }: { source: string; lang: CodeLang }) {
  return (
    <figure className="code">
      <figcaption>{lang === 'python' ? 'Python 3' : 'JavaScript'}</figcaption>
      <pre tabIndex={0} aria-label={`${lang === 'python' ? 'Python' : 'JavaScript'} code`}>
        <code>{highlight(source, lang)}</code>
      </pre>
    </figure>
  );
}
