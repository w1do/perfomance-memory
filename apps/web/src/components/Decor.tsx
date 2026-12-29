import type { CSSProperties } from 'react';
import { decorUrl } from '../lib/assets';

export function Decor({
  name,
  className = '',
}: {
  name: 'decor-1' | 'decor-2';
  className?: string;
}) {
  const url = decorUrl(name);
  if (!url) return null;
  return (
    <span
      aria-hidden="true"
      className={`decor ${className}`}
      style={{ '--decor': `url("${url}")` } as CSSProperties}
    />
  );
}
