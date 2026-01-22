import React, { useEffect, useState } from 'react';

const STORAGE_KEY = 'adminSettings';

const defaultSettings = {
  platformFeePercent: 5,
  managerApprovalMode: 'manual',
  emailTemplates: {
    managerApproved: 'Hello {{name}}, your manager account has been approved. You can now access your dashboard.',
    managerRejected: 'Hello {{name}}, your manager account was not approved. Reason: {{reason}}.',
    bookingApproved: 'Hello {{name}}, your booking has been approved. You can proceed with check-in.'
  }
};

const AdminSettings = () => {
  const [settings, setSettings] = useState(defaultSettings);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        setSettings(JSON.parse(stored));
      } catch {
        setSettings(defaultSettings);
      }
    }
  }, []);

  const handleSave = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">Platform Settings</h2>
        <p className="text-gray-600">Manage platform fees, approvals, and email templates.</p>
      </div>

      <div className="bg-white shadow rounded-lg p-6 space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-3">Platform Fees</h3>
          <div className="flex items-center gap-4">
            <input
              type="number"
              min="0"
              max="20"
              value={settings.platformFeePercent}
              onChange={(e) => setSettings({ ...settings, platformFeePercent: Number(e.target.value) })}
              className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <span className="text-sm text-gray-600">% platform fee (used for admin reporting)</span>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-3">Manager Approvals</h3>
          <div className="flex gap-4">
            {['manual', 'auto'].map((mode) => (
              <label key={mode} className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="radio"
                  name="managerApprovalMode"
                  value={mode}
                  checked={settings.managerApprovalMode === mode}
                  onChange={(e) => setSettings({ ...settings, managerApprovalMode: e.target.value })}
                />
                {mode === 'manual' ? 'Manual approval' : 'Auto-approve when onboarding is complete'}
              </label>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Note: This is a dashboard setting stored locally. Backend logic still enforces approvals.
          </p>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-3">Email Templates</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Manager Approved</label>
              <textarea
                rows={3}
                value={settings.emailTemplates.managerApproved}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    emailTemplates: { ...settings.emailTemplates, managerApproved: e.target.value }
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Manager Rejected</label>
              <textarea
                rows={3}
                value={settings.emailTemplates.managerRejected}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    emailTemplates: { ...settings.emailTemplates, managerRejected: e.target.value }
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Booking Approved</label>
              <textarea
                rows={3}
                value={settings.emailTemplates.bookingApproved}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    emailTemplates: { ...settings.emailTemplates, bookingApproved: e.target.value }
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <p className="text-xs text-gray-500">
              Use placeholders like {'{{name}}'} and {'{{reason}}'}. Templates are stored locally for now.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <button
            onClick={handleSave}
            className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Save Settings
          </button>
          {saved && <span className="text-sm text-green-600">Settings saved.</span>}
        </div>
      </div>
    </div>
  );
};

export default AdminSettings;
