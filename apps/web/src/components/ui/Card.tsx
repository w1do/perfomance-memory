import { forwardRef, type CSSProperties, type ElementType, type HTMLAttributes } from 'react';
import type { Tone } from '../../lib/roles';

export type CardProps = HTMLAttributes<HTMLElement> & {
  as?: 'section' | 'article' | 'aside' | 'div' | 'form';
  tone?: Tone;
  index?: number;
  reveal?: boolean;
  lift?: boolean;
};

export const Card = forwardRef<HTMLElement, CardProps>(function Card(
  { as = 'section', tone, index, reveal = true, lift, className = '', style, children, ...rest },
  ref,
) {
  const Tag = as as ElementType;
  const cls = ['card', reveal && 'enter', className].filter(Boolean).join(' ');
  const vars = index === undefined ? style : ({ ...style, '--i': index } as CSSProperties);
  return (
    <Tag
      ref={ref}
      className={cls}
      data-role={tone}
      data-lift={(lift ?? true) ? '' : undefined}
      style={vars}
      {...rest}
    >
      {children}
    </Tag>
  );
});
