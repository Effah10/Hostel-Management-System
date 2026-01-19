import React, { useState, useEffect } from 'react';
import api from '../../api/axiosConfig';

const Settings = ({ 
  user, 
  hostel, 
  hostels = [], 
  selectedHostelId, 
  onHostelSelect, 
  onHostelUpdate 
}) => {
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [currentHostelId, setCurrentHostelId] = useState(hostel?._id || selectedHostelId || '');

  // Profile form data
  const [profileData, setProfileData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    contact: {
      phone: user?.contact?.phone || '',
      address: user?.contact?.address || ''
    }
  });

  // Hostel form data
  const [hostelData, setHostelData] = useState({
    name: hostel?.name || '',
    description: hostel?.description || '',
    contact_info: {
      phone: hostel?.contact_info?.phone || '',
      email: hostel?.contact_info?.email || ''
    },
    payment_info: {
      bank_name: hostel?.payment_info?.bank_name || '',
      account_name: hostel?.payment_info?.account_name || '',
      account_number: hostel?.payment_info?.account_number || '',
      mobile_money: hostel?.payment_info?.mobile_money || '',
      instructions: hostel?.payment_info?.instructions || ''
    },
    amenities: hostel?.amenities || [],
    rules: hostel?.rules || []
  });

  useEffect(() => {
    setCurrentHostelId(hostel?._id || selectedHostelId || '');
  }, [hostel, selectedHostelId]);

  // Sync profile data when user prop changes
  useEffect(() => {
    if (user) {
      setProfileData({
        name: user.name || '',
        email: user.email || '',
        contact: {
          phone: user.contact?.phone || '',
          address: user.contact?.address || ''
        }
      });
    }
  }, [user]);

  // Sync hostel data when hostel prop changes
  useEffect(() => {
    if (hostel) {
      setHostelData({
        name: hostel.name || '',
        description: hostel.description || '',
        contact_info: {
          phone: hostel.contact_info?.phone || '',
          email: hostel.contact_info?.email || ''
        },
        payment_info: {
          bank_name: hostel.payment_info?.bank_name || '',
          account_name: hostel.payment_info?.account_name || '',
          account_number: hostel.payment_info?.account_number || '',
          mobile_money: hostel.payment_info?.mobile_money || '',
          instructions: hostel.payment_info?.instructions || ''
        },
        amenities: hostel.amenities || [],
        rules: hostel.rules || []
      });
    } else {
      setHostelData({
        name: '',
        description: '',
        contact_info: {
          phone: '',
          email: ''
        },
        payment_info: {
          bank_name: '',
          account_name: '',
          account_number: '',
          mobile_money: '',
          instructions: ''
        },
        amenities: [],
        rules: []
      });
    }
  }, [hostel]);

  // Password form data
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    next: false,
    confirm: false
  });

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await api.put('/auth/profile', profileData);
      if (response.data.success) {
        setSuccess('Profile updated successfully!');
        
        // Get updated user data from response
        const updatedUserData = response.data.data?.user || profileData;
        const updatedUser = { ...user, ...updatedUserData };
        
        // Update localStorage with new user data
        localStorage.setItem('user', JSON.stringify(updatedUser));
        
        // Dispatch event to notify all components of profile update
        window.dispatchEvent(new CustomEvent('profileUpdated', { 
          detail: { user: updatedUser } 
        }));
        
        // Also dispatch a general user update event
        window.dispatchEvent(new Event('userUpdated'));
      }
    } catch (error) {
      console.error('Error updating profile:', error);
      setError('Failed to update profile: ' + (error.response?.data?.message || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleHostelUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    // Check if hostel exists
    if (!currentHostelId) {
      setError('Select a hostel to update or create one first.');
      setLoading(false);
      return;
    }

    try {
      const response = await api.put(`/hostels/${currentHostelId}`, hostelData);
      if (response.data.success) {
        setSuccess('Hostel information updated successfully!');
        
        // Get updated hostel data from response
        const updatedHostel = response.data.data;
        
        // Update hostel state if callback is provided
        if (onHostelUpdate) {
          onHostelUpdate(updatedHostel);
        }
        
        // Dispatch event to notify all components of hostel update
        window.dispatchEvent(new CustomEvent('hostelUpdated', { 
          detail: { hostel: updatedHostel } 
        }));
        
        // Also dispatch a general hostels updated event
        window.dispatchEvent(new Event('hostelsUpdated'));
      }
    } catch (error) {
      console.error('Error updating hostel:', error);
      setError('Failed to update hostel: ' + (error.response?.data?.message || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setError('New passwords do not match');
      setLoading(false);
      return;
    }

    try {
      const response = await api.put('/auth/change-password', {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword
      });
      if (response.data.success) {
        setSuccess('Password changed successfully!');
        setPasswordData({
          currentPassword: '',
          newPassword: '',
          confirmPassword: ''
        });
      }
    } catch (error) {
      console.error('Error changing password:', error);
      setError('Failed to change password: ' + (error.response?.data?.message || error.message));
    } finally {
      setLoading(false);
    }
  };

  const addAmenity = () => {
    setHostelData({
      ...hostelData,
      amenities: [...hostelData.amenities, { name: '', description: '' }]
    });
  };

  const removeAmenity = (index) => {
    setHostelData({
      ...hostelData,
      amenities: hostelData.amenities.filter((_, i) => i !== index)
    });
  };

  const updateAmenity = (index, field, value) => {
    const updatedAmenities = [...hostelData.amenities];
    updatedAmenities[index][field] = value;
    setHostelData({
      ...hostelData,
      amenities: updatedAmenities
    });
  };

  const addRule = () => {
    setHostelData({
      ...hostelData,
      rules: [...hostelData.rules, '']
    });
  };

  const removeRule = (index) => {
    setHostelData({
      ...hostelData,
      rules: hostelData.rules.filter((_, i) => i !== index)
    });
  };

  const updateRule = (index, value) => {
    const updatedRules = [...hostelData.rules];
    updatedRules[index] = value;
    setHostelData({
      ...hostelData,
      rules: updatedRules
    });
  };

  // Payment settings state
  const [paymentSettings, setPaymentSettings] = useState({
    enable_online_payments: hostel?.paystack_settings?.enable_online_payments || false,
    subaccount_code: hostel?.paystack_settings?.subaccount_code || '',
    subaccount_verified: hostel?.paystack_settings?.subaccount_verified || false,
    subaccount_business_name: hostel?.paystack_settings?.subaccount_business_name || ''
  });
  const [verifyingSubaccount, setVerifyingSubaccount] = useState(false);
  const [subaccountVerificationResult, setSubaccountVerificationResult] = useState(null);

  // Sync payment settings when hostel changes
  useEffect(() => {
    if (hostel?.paystack_settings) {
      setPaymentSettings({
        enable_online_payments: hostel.paystack_settings.enable_online_payments || false,
        subaccount_code: hostel.paystack_settings.subaccount_code || '',
        subaccount_verified: hostel.paystack_settings.subaccount_verified || false,
        subaccount_business_name: hostel.paystack_settings.subaccount_business_name || ''
      });
    } else {
      setPaymentSettings({
        enable_online_payments: false,
        subaccount_code: '',
        subaccount_verified: false,
        subaccount_business_name: ''
      });
    }
    setSubaccountVerificationResult(null);
  }, [hostel]);

  const handleVerifySubaccount = async () => {
    if (!currentHostelId) {
      setError('Please select a hostel first');
      return;
    }

    if (!paymentSettings.subaccount_code.trim()) {
      setError('Please enter a subaccount code');
      return;
    }

    try {
      setVerifyingSubaccount(true);
      setError(null);
      setSubaccountVerificationResult(null);

      const response = await api.post('/payments/verify-subaccount', {
        hostel_id: currentHostelId,
        subaccount_code: paymentSettings.subaccount_code.trim().toUpperCase()
      });

      if (response.data.success) {
        setSubaccountVerificationResult({
          success: true,
          data: response.data.data
        });
        setPaymentSettings(prev => ({
          ...prev,
          subaccount_verified: true,
          subaccount_business_name: response.data.data.business_name
        }));
        setSuccess('Subaccount verified successfully!');
        
        // Refresh hostel data
        if (onHostelUpdate) {
          onHostelUpdate();
        }
      }
    } catch (err) {
      setSubaccountVerificationResult({
        success: false,
        message: err.response?.data?.message || 'Failed to verify subaccount'
      });
      setError(err.response?.data?.message || 'Failed to verify subaccount');
    } finally {
      setVerifyingSubaccount(false);
    }
  };

  const handleToggleOnlinePayments = async (enabled) => {
    if (!currentHostelId) {
      setError('Please select a hostel first');
      return;
    }

    if (enabled && !paymentSettings.subaccount_verified) {
      setError('Please verify your Paystack subaccount before enabling online payments');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await api.patch('/payments/hostel-settings', {
        hostel_id: currentHostelId,
        enable_online_payments: enabled
      });

      if (response.data.success) {
        setPaymentSettings(prev => ({
          ...prev,
          enable_online_payments: enabled
        }));
        setSuccess(enabled ? 'Online payments enabled successfully!' : 'Online payments disabled successfully!');
        
        // Refresh hostel data
        if (onHostelUpdate) {
          onHostelUpdate();
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update payment settings');
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { id: 'profile', name: 'Profile', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
    { id: 'hostel', name: 'Hostel Info', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
    { id: 'payments', name: 'Payment Settings', icon: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z' },
    { id: 'password', name: 'Password', icon: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z' }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Settings</h2>
          <p className="text-gray-600">Manage your profile and hostel information</p>
        </div>
        {hostels.length > 0 && (
          <div className="flex items-center gap-3">
            <label className="text-sm text-gray-600" htmlFor="hostel-selector">
              {hostels.length > 1 ? 'Choose a hostel:' : 'Active hostel:'}
            </label>
            <select
              id="hostel-selector"
              value={currentHostelId || ''}
              onChange={(e) => {
                const newId = e.target.value;
                setCurrentHostelId(newId);
                if (onHostelSelect) {
                  onHostelSelect(newId);
                }
              }}
              className="border border-gray-300 rounded-md shadow-sm text-sm px-3 py-2 focus:ring-green-500 focus:border-green-500"
            >
              <option value="">Select hostel</option>
              {hostels.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name || 'Unnamed Hostel'}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {hostels.length === 0 ? (
        <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-lg p-4">
          <p className="text-sm">
            No hostel found yet. Please create a hostel from the <span className="font-medium">Manage Hostels</span> tab to manage payment details here.
          </p>
        </div>
      ) : (
        <div className="bg-green-50 border border-green-200 text-green-800 rounded-lg p-4 flex flex-wrap items-center gap-3">
          <p className="text-sm font-medium">
            Select a hostel to review or edit its information:
          </p>
          <div className="flex items-center gap-2">
            <label className="text-sm text-green-700" htmlFor="hostel-quick-selector">
              Hostel:
            </label>
            <select
              id="hostel-quick-selector"
              value={currentHostelId || ''}
              onChange={(e) => {
                const newId = e.target.value;
                setCurrentHostelId(newId);
                if (onHostelSelect) {
                  onHostelSelect(newId);
                }
              }}
              className="border border-green-300 bg-white rounded-md shadow-sm text-sm px-3 py-2 focus:ring-green-500 focus:border-green-500"
            >
              <option value="">Choose hostel</option>
              {hostels.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name || 'Unnamed Hostel'}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Success/Error Messages */}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-green-800">{success}</p>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white shadow rounded-lg">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-8 px-6">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`${
                  activeTab === tab.id
                    ? 'border-green-500 text-green-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center`}
              >
                <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tab.icon} />
                </svg>
                {tab.name}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-6">
          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <form onSubmit={handleProfileUpdate} className="space-y-6">
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-4">Profile Information</h3>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Full Name</label>
                    <input
                      type="text"
                      required
                      value={profileData.name}
                      onChange={(e) => setProfileData({...profileData, name: e.target.value})}
                      className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Email</label>
                    <input
                      type="email"
                      required
                      value={profileData.email}
                      onChange={(e) => setProfileData({...profileData, email: e.target.value})}
                      className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Phone</label>
                    <input
                      type="tel"
                      value={profileData.contact.phone}
                      onChange={(e) => setProfileData({
                        ...profileData, 
                        contact: {...profileData.contact, phone: e.target.value}
                      })}
                      className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Address</label>
                    <input
                      type="text"
                      value={profileData.contact.address}
                      onChange={(e) => setProfileData({
                        ...profileData, 
                        contact: {...profileData.contact, address: e.target.value}
                      })}
                      className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50"
                >
                  {loading ? 'Updating...' : 'Update Profile'}
                </button>
              </div>
            </form>
          )}

          {/* Hostel Tab */}
          {activeTab === 'hostel' && (
            <form onSubmit={handleHostelUpdate} className="space-y-6">
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-4">Hostel Information</h3>
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Hostel Name</label>
                      <input
                        type="text"
                        required
                        value={hostelData.name}
                        onChange={(e) => setHostelData({...hostelData, name: e.target.value})}
                        className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Contact Phone</label>
                      <input
                        type="tel"
                        required
                        value={hostelData.contact_info.phone}
                        onChange={(e) => setHostelData({
                          ...hostelData, 
                          contact_info: {...hostelData.contact_info, phone: e.target.value}
                        })}
                        className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Description</label>
                    <textarea
                      required
                      rows={3}
                      value={hostelData.description}
                      onChange={(e) => setHostelData({...hostelData, description: e.target.value})}
                      className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Contact Email</label>
                    <input
                      type="email"
                      required
                      value={hostelData.contact_info.email}
                      onChange={(e) => setHostelData({
                        ...hostelData, 
                        contact_info: {...hostelData.contact_info, email: e.target.value}
                      })}
                      className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Bank Name</label>
                      <input
                        type="text"
                        value={hostelData.payment_info.bank_name}
                        onChange={(e) => setHostelData({
                          ...hostelData,
                          payment_info: { ...hostelData.payment_info, bank_name: e.target.value }
                        })}
                        placeholder="e.g., GCB Bank"
                        className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Account Name</label>
                      <input
                        type="text"
                        value={hostelData.payment_info.account_name}
                        onChange={(e) => setHostelData({
                          ...hostelData,
                          payment_info: { ...hostelData.payment_info, account_name: e.target.value }
                        })}
                        placeholder="Account holder's name"
                        className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Account Number</label>
                      <input
                        type="text"
                        value={hostelData.payment_info.account_number}
                        onChange={(e) => setHostelData({
                          ...hostelData,
                          payment_info: { ...hostelData.payment_info, account_number: e.target.value }
                        })}
                        placeholder="e.g., 1234567890"
                        className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Mobile Money Number</label>
                      <input
                        type="text"
                        value={hostelData.payment_info.mobile_money}
                        onChange={(e) => setHostelData({
                          ...hostelData,
                          payment_info: { ...hostelData.payment_info, mobile_money: e.target.value }
                        })}
                        placeholder="e.g., +233 24 XXX XXXX"
                        className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Payment Instructions</label>
                    <textarea
                      rows={3}
                      value={hostelData.payment_info.instructions}
                      onChange={(e) => setHostelData({
                        ...hostelData,
                        payment_info: { ...hostelData.payment_info, instructions: e.target.value }
                      })}
                      placeholder="Provide any extra details students should know before paying."
                      className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                    />
                  </div>

                  {/* Amenities */}
                  <div>
                    <div className="flex justify-between items-center mb-4">
                      <label className="block text-sm font-medium text-gray-700">Amenities</label>
                      <button
                        type="button"
                        onClick={addAmenity}
                        className="text-sm text-green-600 hover:text-green-500"
                      >
                        + Add Amenity
                      </button>
                    </div>
                    <div className="space-y-3">
                      {hostelData.amenities.map((amenity, index) => (
                        <div key={index} className="flex space-x-3">
                          <input
                            type="text"
                            placeholder="Amenity name"
                            value={amenity.name}
                            onChange={(e) => updateAmenity(index, 'name', e.target.value)}
                            className="flex-1 border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                          />
                          <input
                            type="text"
                            placeholder="Description"
                            value={amenity.description}
                            onChange={(e) => updateAmenity(index, 'description', e.target.value)}
                            className="flex-1 border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                          />
                          <button
                            type="button"
                            onClick={() => removeAmenity(index)}
                            className="text-red-600 hover:text-red-500"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Rules */}
                  <div>
                    <div className="flex justify-between items-center mb-4">
                      <label className="block text-sm font-medium text-gray-700">Rules</label>
                      <button
                        type="button"
                        onClick={addRule}
                        className="text-sm text-green-600 hover:text-green-500"
                      >
                        + Add Rule
                      </button>
                    </div>
                    <div className="space-y-3">
                      {hostelData.rules.map((rule, index) => (
                        <div key={index} className="flex space-x-3">
                          <input
                            type="text"
                            placeholder="Hostel rule"
                            value={rule}
                            onChange={(e) => updateRule(index, e.target.value)}
                            className="flex-1 border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                          />
                          <button
                            type="button"
                            onClick={() => removeRule(index)}
                            className="text-red-600 hover:text-red-500"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50"
                >
                  {loading ? 'Updating...' : 'Update Hostel'}
                </button>
              </div>
            </form>
          )}

          {/* Password Tab */}
          {activeTab === 'payments' && currentHostelId && (
            <div className="bg-white rounded-lg shadow-md p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-6">Payment Settings</h3>
              
              {/* Online Payments Toggle */}
              <div className="mb-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h4 className="text-md font-semibold text-gray-900">Enable Online Payments</h4>
                    <p className="text-sm text-gray-600 mt-1">
                      Allow students to pay online via Paystack. Payments go directly to your connected bank account.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={paymentSettings.enable_online_payments}
                      onChange={(e) => handleToggleOnlinePayments(e.target.checked)}
                      disabled={loading || !paymentSettings.subaccount_verified}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600 disabled:opacity-50"></div>
                  </label>
                </div>
                {!paymentSettings.subaccount_verified && (
                  <p className="text-sm text-yellow-700 bg-yellow-100 p-2 rounded">
                    ⚠️ Please verify your Paystack subaccount below before enabling online payments.
                  </p>
                )}
              </div>

              {/* Paystack Subaccount Section */}
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Paystack Subaccount Code
                  </label>
                  <div className="flex gap-3">
                    <input
                      type="text"
                      value={paymentSettings.subaccount_code}
                      onChange={(e) => setPaymentSettings({
                        ...paymentSettings,
                        subaccount_code: e.target.value.toUpperCase()
                      })}
                      placeholder="ACCT_xxxxxx"
                      disabled={verifyingSubaccount || paymentSettings.subaccount_verified}
                      className="flex-1 border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                    />
                    <button
                      type="button"
                      onClick={handleVerifySubaccount}
                      disabled={verifyingSubaccount || paymentSettings.subaccount_verified || !paymentSettings.subaccount_code.trim()}
                      className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {verifyingSubaccount ? 'Verifying...' : paymentSettings.subaccount_verified ? 'Verified ✓' : 'Verify'}
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    Enter your Paystack subaccount code. You can find this in your Paystack dashboard under Settings → Subaccounts.
                  </p>
                </div>

                {/* Verification Result */}
                {subaccountVerificationResult && (
                  <div className={`p-4 rounded-lg ${
                    subaccountVerificationResult.success 
                      ? 'bg-green-50 border border-green-200' 
                      : 'bg-red-50 border border-red-200'
                  }`}>
                    {subaccountVerificationResult.success ? (
                      <div>
                        <p className="text-sm font-medium text-green-800 mb-2">✓ Subaccount Verified Successfully!</p>
                        <div className="text-sm text-green-700 space-y-1">
                          <p><strong>Business Name:</strong> {subaccountVerificationResult.data.business_name}</p>
                          <p><strong>Settlement Bank:</strong> {subaccountVerificationResult.data.settlement_bank}</p>
                          <p><strong>Account Number:</strong> {subaccountVerificationResult.data.account_number}</p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-red-800">
                        ✗ {subaccountVerificationResult.message || 'Verification failed'}
                      </p>
                    )}
                  </div>
                )}

                {/* Already Verified Display */}
                {paymentSettings.subaccount_verified && !subaccountVerificationResult && (
                  <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                    <p className="text-sm font-medium text-green-800 mb-2">✓ Subaccount Verified</p>
                    {paymentSettings.subaccount_business_name && (
                      <p className="text-sm text-green-700">
                        <strong>Business Name:</strong> {paymentSettings.subaccount_business_name}
                      </p>
                    )}
                  </div>
                )}

                {/* Info Box */}
                <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
                  <h5 className="text-sm font-semibold text-gray-900 mb-2">How to get your Paystack Subaccount Code:</h5>
                  <ol className="text-xs text-gray-600 space-y-1 list-decimal list-inside">
                    <li>Log in to your Paystack dashboard</li>
                    <li>Go to Settings → Subaccounts</li>
                    <li>Create a new subaccount or select an existing one</li>
                    <li>Copy the Subaccount Code (format: ACCT_xxxxxx)</li>
                    <li>Paste it above and click "Verify"</li>
                  </ol>
                  <p className="text-xs text-gray-500 mt-3">
                    <strong>Note:</strong> When online payments are enabled, 100% of payments go directly to your connected bank account. 
                    HostelHub does not take any commission.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'payments' && !currentHostelId && (
            <div className="bg-white rounded-lg shadow-md p-6">
              <div className="text-center py-8">
                <p className="text-gray-600">Please select a hostel to configure payment settings.</p>
              </div>
            </div>
          )}

          {activeTab === 'password' && (
            <form onSubmit={handlePasswordChange} className="space-y-6">
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-4">Change Password</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Current Password</label>
                    <div className="relative mt-1">
                      <input
                        type={showPasswords.current ? 'text' : 'password'}
                        required
                        value={passwordData.currentPassword}
                        onChange={(e) => setPasswordData({...passwordData, currentPassword: e.target.value})}
                        className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500 pr-11"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(prev => ({ ...prev, current: !prev.current }))}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                        aria-label={showPasswords.current ? 'Hide current password' : 'Show current password'}
                      >
                        {showPasswords.current ? (
                          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a10.05 10.05 0 012.062-3.368m3.281-2.326A9.956 9.956 0 0112 5c4.478 0 8.268 2.943 9.543 7a9.97 9.97 0 01-4.042 5.146M15 12a3 3 0 11-6 0 3 3 0 016 0zM3 3l18 18" />
                          </svg>
                        ) : (
                          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.522 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.478 0-8.268-2.943-9.542-7z" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">New Password</label>
                    <div className="relative mt-1">
                      <input
                        type={showPasswords.next ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={passwordData.newPassword}
                        onChange={(e) => setPasswordData({...passwordData, newPassword: e.target.value})}
                        className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500 pr-11"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(prev => ({ ...prev, next: !prev.next }))}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                        aria-label={showPasswords.next ? 'Hide new password' : 'Show new password'}
                      >
                        {showPasswords.next ? (
                          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a10.05 10.05 0 012.062-3.368m3.281-2.326A9.956 9.956 0 0112 5c4.478 0 8.268 2.943 9.543 7a9.97 9.97 0 01-4.042 5.146M15 12a3 3 0 11-6 0 3 3 0 016 0zM3 3l18 18" />
                          </svg>
                        ) : (
                          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.522 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.478 0-8.268-2.943-9.542-7z" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Confirm New Password</label>
                    <div className="relative mt-1">
                      <input
                        type={showPasswords.confirm ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={passwordData.confirmPassword}
                        onChange={(e) => setPasswordData({...passwordData, confirmPassword: e.target.value})}
                        className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500 pr-11"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(prev => ({ ...prev, confirm: !prev.confirm }))}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                        aria-label={showPasswords.confirm ? 'Hide confirm password' : 'Show confirm password'}
                      >
                        {showPasswords.confirm ? (
                          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a10.05 10.05 0 012.062-3.368m3.281-2.326A9.956 9.956 0 0112 5c4.478 0 8.268 2.943 9.543 7a9.97 9.97 0 01-4.042 5.146M15 12a3 3 0 11-6 0 3 3 0 016 0zM3 3l18 18" />
                          </svg>
                        ) : (
                          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.522 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.478 0-8.268-2.943-9.542-7z" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50"
                >
                  {loading ? 'Changing...' : 'Change Password'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
