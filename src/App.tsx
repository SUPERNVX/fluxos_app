import { lazy, Suspense } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import MobileLayout from './mobile/MobileLayout';
import LibraryPage from './mobile/pages/LibraryPage';
import PlayerPage from './mobile/pages/PlayerPage';
import { EffectsProvider } from './mobile/context/EffectsContext';
import { PlayerProvider } from './mobile/context/PlayerContext';
import { SettingsProvider } from './mobile/context/SettingsContext';
import { LibraryProvider } from './mobile/context/LibraryContext';
import { STORAGE_KEYS } from './mobile/constants';

const SearchPage = lazy(() => import('./mobile/pages/SearchPage'));
const EffectsPage = lazy(() => import('./mobile/pages/EffectsPage'));
const SettingsPage = lazy(() => import('./mobile/pages/SettingsPage'));
const PlaylistsPage = lazy(() => import('./mobile/pages/PlaylistsPage'));
const PlaylistDetailPage = lazy(() => import('./mobile/pages/PlaylistDetailPage'));
const OnboardingPage = lazy(() => import('./mobile/pages/OnboardingPage'));

export default function App() {
  const isOnboardingComplete = localStorage.getItem(STORAGE_KEYS.ONBOARDING_COMPLETED) === 'true';

  return (
    <Router>
      <SettingsProvider>
        <LibraryProvider>
          <EffectsProvider>
            <PlayerProvider>
              <Suspense fallback={null}>
                <Routes>
                  <Route path="/onboarding" element={<OnboardingPage />} />
                  <Route path="/" element={<MobileLayout />}>
                    <Route index element={
                      isOnboardingComplete
                        ? <Navigate to="/library" replace />
                        : <Navigate to="/onboarding" replace />
                    } />
                    <Route path="library" element={<LibraryPage />} />
                    <Route path="search" element={<SearchPage />} />
                    <Route path="player" element={<PlayerPage />} />
                    <Route path="effects" element={<EffectsPage />} />
                    <Route path="settings" element={<SettingsPage />} />
                    <Route path="playlists" element={<PlaylistsPage />} />
                    <Route path="playlist/:id" element={<PlaylistDetailPage />} />
                  </Route>
                </Routes>
              </Suspense>
            </PlayerProvider>
          </EffectsProvider>
        </LibraryProvider>
      </SettingsProvider>
    </Router>
  );
}
