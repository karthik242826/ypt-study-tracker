import React, { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';
import TimerView from './components/TimerView';
import PlannerView from './components/PlannerView';
import StatsView from './components/StatsView';
import MocksView from './components/MocksView';
import ExamsTasksView from './components/ExamsTasksView';
import FocusModeOverlay from './components/FocusModeOverlay';
import BackupSettingsModal from './components/BackupSettingsModal';
import DeviceSyncModal from './components/DeviceSyncModal';
import Toast from './components/Toast';

export default function App() {
  const [backupOpen, setBackupOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AppShell
        onOpenBackup={() => setBackupOpen(true)}
        onOpenSync={() => setSyncOpen(true)}
      >
        <Routes>
          <Route index element={<TimerView onOpenBackup={() => setBackupOpen(true)} />} />
          <Route path="planner" element={<PlannerView />} />
          <Route path="stats" element={<StatsView />} />
          <Route path="mocks" element={<MocksView />} />
          <Route path="exams" element={<ExamsTasksView />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>

      <FocusModeOverlay />
      {backupOpen && (
        <BackupSettingsModal
          onClose={() => setBackupOpen(false)}
          onOpenSync={() => {
            setBackupOpen(false);
            setSyncOpen(true);
          }}
        />
      )}
      {syncOpen && <DeviceSyncModal onClose={() => setSyncOpen(false)} />}
      <Toast />
    </BrowserRouter>
  );
}
