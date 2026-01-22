import React, { useEffect, useState } from 'react';
import api from '../../api/axiosConfig';

const ManagerApprovals = () => {
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectingManager, setRejectingManager] = useState(null);

  const fetchPending = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/onboarding/pending-approvals');
      const data = response.data?.data || [];
      setManagers(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load pending approvals.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPending();
  }, []);

  const handleApprove = async (managerId) => {
    try {
      setProcessingId(managerId);
      await api.patch(`/onboarding/${managerId}/approve`);
      await fetchPending();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to approve manager.');
    } finally {
      setProcessingId(null);
    }
  };

  const openRejectModal = (manager) => {
    setRejectingManager(manager);
    setRejectReason('');
  };

  const handleReject = async () => {
    if (!rejectReason.trim() || !rejectingManager?._id) return;
    try {
      setProcessingId(rejectingManager._id);
      await api.patch(`/onboarding/${rejectingManager._id}/reject`, {
        rejectionReason: rejectReason.trim()
      });
      setRejectingManager(null);
      setRejectReason('');
      await fetchPending();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reject manager.');
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="bg-white shadow rounded-lg p-6">
        <div className="animate-pulse space-y-3">
          <div className="h-6 bg-gray-200 rounded w-1/4"></div>
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-gray-200 rounded"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Manager Approvals</h2>
          <p className="text-gray-600">Approve or reject manager onboarding requests.</p>
        </div>
        <button
          onClick={fetchPending}
          className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="bg-white shadow rounded-lg">
        <div className="p-6">
          {managers.length === 0 ? (
            <div className="text-center py-10 text-gray-500">
              No pending manager approvals.
            </div>
          ) : (
            <div className="space-y-4">
              {managers.map((manager) => (
                <div
                  key={manager._id}
                  className="border border-gray-200 rounded-lg p-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{manager.name || 'Manager'}</p>
                    <p className="text-sm text-gray-600">{manager.email}</p>
                    <div className="mt-2 text-xs text-gray-500 space-y-1">
                      <p>Phone: {manager.contact?.phone || 'N/A'}</p>
                      <p>Hostel: {manager.hostel_id?.name || 'Not linked yet'}</p>
                      <p>Status: {manager.approvalStatus?.status || 'pending'}</p>
                      <p>Progress: {manager.onboarding?.progress || 0}%</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleApprove(manager._id)}
                      disabled={processingId === manager._id}
                      className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {processingId === manager._id ? 'Approving...' : 'Approve'}
                    </button>
                    <button
                      onClick={() => openRejectModal(manager)}
                      disabled={processingId === manager._id}
                      className="px-4 py-2 text-sm border border-red-300 text-red-600 rounded-lg hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {rejectingManager && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-md p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Reject Manager</h3>
            <p className="text-sm text-gray-600 mb-4">
              Provide a reason for rejecting {rejectingManager.name || 'this manager'}.
            </p>
            <textarea
              rows={4}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Reason for rejection"
            />
            <div className="mt-4 flex justify-end gap-3">
              <button
                onClick={() => setRejectingManager(null)}
                className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={!rejectReason.trim() || processingId === rejectingManager._id}
                className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {processingId === rejectingManager._id ? 'Rejecting...' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManagerApprovals;
