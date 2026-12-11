import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { JourneyPlannerPage } from './pages/JourneyPlannerPage';
import { LiveTrackingPage } from './pages/LiveTrackingPage';
import { RoutesPage } from './pages/RoutesPage';
import { SchedulesPage } from './pages/SchedulesPage';
import { StopsPage } from './pages/StopsPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="live" element={<LiveTrackingPage />} />
          <Route path="routes" element={<RoutesPage />} />
          <Route path="stops" element={<StopsPage />} />
          <Route path="schedules" element={<SchedulesPage />} />
          <Route path="planner" element={<JourneyPlannerPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
