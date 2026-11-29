import { useMemo } from 'react';
import { GLYPH_H, textRuns } from '../art/font';

interface Props {
  text: string;
  className?: string;
  /** Colour of the 1-pixel drop shadow. Omit for none. */
  shadow?: string;
  /** Text for assistive tech. Defaults to `text`. Pass null to hide when the text is also given another way. */
  label?: string | null;
}

/** Crisp bitmap display text rendered as SVG. Its size comes from the CSS height. */
export function PixelText({ text, className, shadow, label }: Props) {
  const { d, width } = useMemo(() => {
    const { runs, width } = textRuns(text);
    return { d: runs.map(([x, y, w]) => `M${x} ${y}h${w}v1h${-w}z`).join(''), width };
  }, [text]);
  const pad = shadow ? 1 : 0;
  const a11y = label === null ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label ?? text };
  return (
    <svg
      className={`pixel-text ${className ?? ''}`}
      viewBox={`0 0 ${width + pad} ${GLYPH_H + pad}`}
      shapeRendering="crispEdges"
      {...a11y}
    >
      {shadow && <path d={d} fill={shadow} transform="translate(1 1)" />}
      <path d={d} fill="currentColor" />
    </svg>
  );
}
