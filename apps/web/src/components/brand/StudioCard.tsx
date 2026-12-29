import { useStatus } from '../../hooks/useStatus';
import { Card } from '../ui/Card';

const host = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

export function StudioCard() {
  const links = useStatus().data?.links;
  if (!links || (!links.studio && !links.contact)) return null;
  const name = links.studio_name || host(links.studio);
  return (
    <Card as="aside" tone="ui" className="studio-card" reveal={false} lift={false}>
      <div>
        <div className="eyebrow">Разработка digital и AI-продуктов</div>
        <p className="studio-card__lead">
          {name} — сделаем ваш AI-продукт: от идеи и прототипа до запуска.
        </p>
      </div>
      <div className="studio-card__links">
        {links.contact && (
          <a
            href={links.contact}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary no-underline"
          >
            Связаться со мной
          </a>
        )}
        {links.studio && (
          <a
            href={links.studio}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost no-underline"
          >
            {host(links.studio)}
          </a>
        )}
        {links.telegram && (
          <a
            href={links.telegram}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost no-underline"
          >
            Группа в Telegram
          </a>
        )}
      </div>
    </Card>
  );
}
