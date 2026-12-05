import HeroSection from '@/components/features/Home/HeroSection';
import { lazy, startTransition, Suspense, useEffect, useState } from 'react';
import useHomeStats from '@/components/features/Home/useHomeStats';

const StatsSection = lazy(() => import('@/components/features/Home/StatsSection'));
const ChallengeTypes = lazy(() => import('@/components/features/Home/ChallengeTypes'));
const UpcomingContests = lazy(() => import('@/components/features/Home/UpcomingContests'));
const LeaderboardPreview = lazy(() => import('@/components/features/Home/LeaderboardPreview'));

function Home() {
  const { stats, leaderboard, upcomingContests, loading } = useHomeStats();
  const [showDeferredSections, setShowDeferredSections] = useState(false);

  useEffect(() => {
    const showSections = () => {
      startTransition(() => setShowDeferredSections(true));
    };

    if ('requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(showSections, { timeout: 1200 });
      return () => window.cancelIdleCallback(idleId);
    }

    const timeoutId = window.setTimeout(showSections, 300);
    return () => window.clearTimeout(timeoutId);
  }, []);

  return (
    <div className="-mt-10">
      <HeroSection />
      {/* Reserve below-the-fold space so idle-loaded sections do not push a visible footer away. */}
      <div className="min-h-screen">
        {showDeferredSections && (
          <Suspense fallback={null}>
            <StatsSection stats={stats} isLoading={loading} />
            <ChallengeTypes />
            <UpcomingContests contests={upcomingContests} isLoading={loading} />
            <LeaderboardPreview topUsers={leaderboard} isLoading={loading} />
          </Suspense>
        )}
      </div>
    </div>
  );
}

export default Home;
