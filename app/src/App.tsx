import { useLayoutEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import TabBar from './components/TabBar';
import ExercisePage from './pages/Exercise/ExercisePage';
import LibraryPage from './pages/Library/LibraryPage';
import RigSheetPage from './pages/RigSheet/RigSheetPage';
import RunPage from './pages/Run/RunPage';
import TodayPage from './pages/Today/TodayPage';

export default function App() {
  const { pathname } = useLocation();

  // 換頁時回到最上面（搜尋字串改變不算換頁）。
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <main className="page">
        <Routes>
          <Route path="/" element={<TodayPage />} />
          <Route path="/run" element={<RunPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/exercise/:id" element={<ExercisePage />} />
          {/* 開發用：檢查 2D 示範的格子圖，正式版不會有 */}
          {import.meta.env.DEV && <Route path="/rig-sheet/:id" element={<RigSheetPage />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <TabBar />
    </>
  );
}
