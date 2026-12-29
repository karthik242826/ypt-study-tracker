import React, { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';
import TimerView from './components/TimerView';
import PlannerView from './components/PlannerView';
import StatsView from './components/StatsView';
import ExamsTasksView from './components/ExamsTasksView';
import FocusModeOverlay from './components/FocusModeOverlay';
import BackupSettingsModal from './components/BackupSettingsModal';
import Toast from './components/Toast';

export default function App() {
  const [backupOpen, setBackupOpen] = useState(false);

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AppShell onOpenBackup={() => setBackupOpen(true)}>
        <Routes>
          <Route index element={<TimerView onOpenBackup={() => setBackupOpen(true)} />} />
          <Route path="planner" element={<PlannerView />} />
          <Route path="stats" element={<StatsView />} />
          <Route path="exams" element={<ExamsTasksView />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>

      <FocusModeOverlay />
      {backupOpen && <BackupSettingsModal onClose={() => setBackupOpen(false)} />}
      <Toast />
    </BrowserRouter>
  );
}
