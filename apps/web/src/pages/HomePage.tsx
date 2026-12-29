import { CaptureCard } from '../components/CaptureCard';
import { ActivityCalendar } from '../components/home/ActivityCalendar';
import { FoldersCard } from '../components/home/FoldersCard';
import { RecentCard } from '../components/home/RecentCard';
import { StatsCard } from '../components/home/StatsCard';
import '../styles/home.css';

export function HomePage({
  openFolder,
  openAllRules,
}: {
  openFolder: (path: string | null) => void;
  openAllRules: () => void;
}) {
  return (
    <div className="overview">
      <StatsCard />
      <ActivityCalendar />
      <CaptureCard />
      <FoldersCard onOpenFolder={openFolder} />
      <RecentCard onOpenFolder={openFolder} onOpenAllRules={openAllRules} />
    </div>
  );
}
