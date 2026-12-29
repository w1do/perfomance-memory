const iconUrls = import.meta.glob<string>('../assets/icons/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});
const decorUrls = import.meta.glob<string>('../assets/decor/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});

const byName = (map: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(map).map(([path, v]) => [path.split('/').pop()?.replace('.svg', '') ?? path, v]),
  );

const icons = byName(iconUrls);
const decor = byName(decorUrls);

export type IconName =
  | 'mic'
  | 'stop'
  | 'folder'
  | 'folder-open'
  | 'file'
  | 'chat'
  | 'search'
  | 'filter'
  | 'ai'
  | 'plug'
  | 'pencil'
  | 'trash'
  | 'copy'
  | 'chevron-right'
  | 'chevron-down'
  | 'like'
  | 'dislike'
  | 'code'
  | 'fish'
  | 'plane'
  | 'food'
  | 'project'
  | 'sun'
  | 'moon'
  | 'close'
  | 'plus'
  | 'check'
  | 'clock'
  | 'download'
  | 'upload'
  | 'image'
  | 'server'
  | 'lock'
  | 'logout';

export const iconUrl = (name: IconName): string | null => icons[name] ?? null;
export const decorUrl = (name: 'decor-1' | 'decor-2'): string | null => decor[name] ?? null;

export function domainIcon(domain: string | null | undefined): IconName {
  switch (domain) {
    case 'programming':
      return 'code';
    case 'ai_assistants':
      return 'ai';
    case 'fishing':
      return 'fish';
    case 'travel':
      return 'plane';
    case 'food':
      return 'food';
    case 'project':
      return 'project';
    case 'communication':
      return 'chat';
    default:
      return 'folder';
  }
}
