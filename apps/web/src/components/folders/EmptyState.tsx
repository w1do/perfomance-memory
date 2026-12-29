import type { IconName } from '../../lib/assets';
import { Icon } from '../Icon';

type Kind = 'filtered' | 'folder' | 'nothing' | 'root';

const COPY: Record<Kind, { title: string; text: string; icon: IconName }> = {
  filtered: {
    title: 'Ничего не нашлось',
    text: 'Попробуйте другое слово или снимите фильтры — поиск ищет и по смыслу, и по словам.',
    icon: 'search',
  },
  folder: {
    title: 'В папке пока пусто',
    text: 'Скажите правило на «Обзоре» — модель разложит его по папкам, и оно появится здесь.',
    icon: 'folder',
  },
  nothing: {
    title: 'Правил пока нет',
    text: 'Скажите первую фразу на «Обзоре» — модель разложит её по папкам и полям.',
    icon: 'ai',
  },
  root: {
    title: 'Папок пока нет',
    text: 'Создайте первую папку или добавьте правило — папка появится сама.',
    icon: 'folder-open',
  },
};

export function EmptyState({ kind, onReset }: { kind: Kind; onReset: () => void }) {
  const copy = COPY[kind];
  return (
    <div className="empty-state">
      <span className="empty-state__mark" aria-hidden="true">
        <Icon name={copy.icon} />
      </span>
      <h3 className="empty-state__title">{copy.title}</h3>
      <p className="empty-state__text">{copy.text}</p>
      {kind === 'filtered' && (
        <button type="button" className="btn btn-ghost" onClick={onReset}>
          Сбросить фильтры
        </button>
      )}
    </div>
  );
}
