import { useMemo } from 'react';
import type { SpriteDef } from '../art/sprites';

interface Props {
  def: SpriteDef;
  /** Draw every pixel in one colour (an undiscovered entry). */
  silhouette?: string;
  /** Whole-number enlargement, so every sprite pixel stays square. */
  scale?: number;
  className?: string;
}

/** A sprite as crisp SVG: one path per colour. Decorative; the caller supplies the text. */
export function PixelSprite({ def, silhouette, scale = 1, className }: Props) {
  const { paths, w, h } = useMemo(() => {
    const byColour = new Map<string, string[]>();
    def.rows.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const c = def.pal[row[x]];
        if (!c) {
          x++;
          continue;
        }
        const fill = silhouette ?? c;
        let end = x + 1;
        while (end < row.length && def.pal[row[end]] && (silhouette ?? def.pal[row[end]]) === fill) end++;
        const list = byColour.get(fill) ?? [];
        list.push(`M${x} ${y}h${end - x}v1h${x - end}z`);
        byColour.set(fill, list);
        x = end;
      }
    });
    return { paths: [...byColour].map(([fill, d]) => ({ fill, d: d.join('') })), w: def.rows[0].length, h: def.rows.length };
  }, [def, silhouette]);

  return (
    <svg className={`pixel-sprite ${className ?? ''}`} viewBox={`0 0 ${w} ${h}`} width={w * scale} height={h * scale} shapeRendering="crispEdges" aria-hidden="true">
      {paths.map((p) => (
        <path key={p.fill} d={p.d} fill={p.fill} />
      ))}
    </svg>
  );
}
