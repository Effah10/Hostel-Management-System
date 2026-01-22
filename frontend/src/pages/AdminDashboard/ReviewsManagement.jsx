import React, { useEffect, useState } from 'react';
import api from '../../api/axiosConfig';

const ReviewsManagement = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchReviews = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/issues');
      const issues = response.data?.data?.docs || response.data?.data || response.data || [];
      const feedback = issues.filter((issue) => issue.feedback?.rating);
      setReviews(feedback);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load reviews.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const formatDate = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString();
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
          <h2 className="text-xl font-semibold text-gray-900">Reviews & Feedback</h2>
          <p className="text-gray-600">Monitor student feedback submitted through resolved issues.</p>
        </div>
        <button
          onClick={fetchReviews}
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
          {reviews.length === 0 ? (
            <div className="text-center py-10 text-gray-500">
              No reviews have been submitted yet.
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((review) => (
                <div key={review._id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{review.title}</p>
                      <p className="text-xs text-gray-500">
                        Hostel: {review.hostel_id?.name || 'N/A'} • Student: {review.student_id?.name || 'N/A'}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-semibold text-yellow-600">
                        Rating: {review.feedback?.rating || 'N/A'}/5
                      </div>
                      <div className="text-xs text-gray-500">{formatDate(review.updatedAt)}</div>
                    </div>
                  </div>
                  {review.feedback?.comment && (
                    <p className="mt-3 text-sm text-gray-700">{review.feedback.comment}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReviewsManagement;
