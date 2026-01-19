import React, { useMemo, useState } from 'react';
import api from '../../api/axiosConfig';

const GHANA_CITIES = [
  'Accra',
  'Bolgatanga',
  'Cape Coast',
  'Ho',
  'Koforidua',
  'Kumasi',
  'Navrongo',
  'Obuasi',
  'Sekondi-Takoradi',
  'Sogakope',
  'Sunyani',
  'Takoradi',
  'Tamale',
  'Tarkwa',
  'Tema',
  'Wa',
  'Winneba'
].sort((a, b) => a.localeCompare(b));

const GHANA_UNIVERSITIES = [
  'Accra Institute of Technology',
  'Accra Technical University',
  'Akenten Appiah-Menka University of Skills Training and Entrepreneurial Development',
  'All Nations University',
  'Anglican University College of Technology',
  'Ashesi University',
  'Bolgatanga Technical University',
  'Catholic University of Ghana',
  'Central University',
  'Christian Service University College',
  'Dominion University College',
  'Evangelical Presbyterian University College',
  'Garden City University College',
  'Ghana Baptist University College',
  'Ghana Christian University College',
  'Ghana Communication Technology University',
  'Ghana Institute of Journalism',
  'Ghana Institute of Management and Public Administration',
  'Ghana Military Academy',
  'Ghana Technology University College',
  'Ho Technical University',
  'Islamic University College, Ghana',
  'KAAF University College',
  'Koforidua Technical University',
  'Kwame Nkrumah University of Science and Technology',
  'Lancaster University Ghana',
  'Methodist University College',
  'Presbyterian University College',
  'Regent University College',
  'Sunyani Technical University',
  'Takoradi Technical University',
  'Tamale Technical University',
  'University for Development Studies',
  'University of Cape Coast',
  'University of Education, Winneba',
  'University of Energy and Natural Resources',
  'University of Ghana',
  'University of Health and Allied Sciences',
  'University of Mines and Technology',
  'University of Professional Studies, Accra',
  'Valley View University',
  'Wisconsin International University College'
].sort((a, b) => a.localeCompare(b));

const AMENITIES_LIST = [
  { id: 'wifi', name: 'WiFi', icon: '📶' },
  { id: 'kitchen', name: 'Kitchen', icon: '🍳' },
  { id: 'ac', name: 'Air Conditioning', icon: '❄️' },
  { id: 'laundry', name: 'Laundry', icon: '🧺' },
  { id: 'security', name: '24/7 Security', icon: '🔒' },
  { id: 'parking', name: 'Parking', icon: '🚗' },
  { id: 'gym', name: 'Gym', icon: '💪' },
  { id: 'study', name: 'Study Room', icon: '📚' },
  { id: 'water', name: 'Water Supply', icon: '💧' },
  { id: 'electricity', name: 'Backup Generator', icon: '⚡' }
];

const AddHostelAndRooms = ({ onSuccess, onCancel }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [citySearch, setCitySearch] = useState('');
  const [universitySearch, setUniversitySearch] = useState('');
  
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    location: {
      address: '',
      city: '',
      state: 'Ghana',
    },
    associated_school: '',
    use_semester_pricing: false,
    price_per_room: {
      semester: '',
      yearly: '',
      currency: 'GHS'
    },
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
    images: [],
    rules: ['']
  });

  const filteredCities = useMemo(() => {
    const query = citySearch.trim().toLowerCase();
    if (!query) return GHANA_CITIES;
    return GHANA_CITIES.filter((city) => city.toLowerCase().includes(query));
  }, [citySearch]);

  const filteredUniversities = useMemo(() => {
    const query = universitySearch.trim().toLowerCase();
    if (!query) return GHANA_UNIVERSITIES;
    return GHANA_UNIVERSITIES.filter((school) => school.toLowerCase().includes(query));
  }, [universitySearch]);

  const [blocks, setBlocks] = useState([
    {
      name: 'A',
      floors: [
        { number: 1, roomsCount: 20, capacity: 2, gender: 'male' }
      ]
    }
  ]);

  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [uploadingImages, setUploadingImages] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    if (name.includes('.')) {
      const parts = name.split('.');
      if (parts.length === 2) {
        const [parent, child] = parts;
        setFormData(prev => ({
          ...prev,
          [parent]: {
            ...prev[parent],
            [child]: value
          }
        }));
      } else if (parts.length === 3) {
        const [parent, child, grandchild] = parts;
        setFormData(prev => ({
          ...prev,
          [parent]: {
            ...prev[parent],
            [child]: {
              ...prev[parent][child],
              [grandchild]: value
            }
          }
        }));
      }
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const handleAmenityToggle = (amenity) => {
    setSelectedAmenities(prev => {
      const exists = prev.find(a => a.id === amenity.id);
      if (exists) {
        return prev.filter(a => a.id !== amenity.id);
      } else {
        return [...prev, amenity];
      }
    });
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setUploadingImages(true);
    try {
      const newImages = await Promise.all(
        files.map((file) => {
          return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              resolve({
                file: file,
                preview: reader.result,
                name: file.name,
                size: file.size
              });
            };
            reader.readAsDataURL(file);
          });
        })
      );

      setUploadedImages([...uploadedImages, ...newImages]);
    } catch (uploadError) {
      console.error('Error processing images:', uploadError);
      setError('Failed to process images');
    } finally {
      setUploadingImages(false);
      e.target.value = '';
    }
  };

  const removeUploadedImage = (index) => {
    setUploadedImages(uploadedImages.filter((_, i) => i !== index));
  };

  const uploadImagesToServer = async (hostelId) => {
    if (uploadedImages.length === 0) return [];

    const uploadData = new FormData();
    uploadedImages.forEach((img) => {
      uploadData.append('images', img.file);
    });

    const response = await api.post(`/hostels/${hostelId}/images`, uploadData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });

    return response.data.data.images || [];
  };

  const handleRuleChange = (index, value) => {
    const newRules = [...formData.rules];
    newRules[index] = value;
    setFormData(prev => ({ ...prev, rules: newRules }));
  };

  const addRuleField = () => {
    setFormData(prev => ({
      ...prev,
      rules: [...prev.rules, '']
    }));
  };

  const removeRuleField = (index) => {
    if (formData.rules.length > 1) {
      const newRules = formData.rules.filter((_, i) => i !== index);
      setFormData(prev => ({ ...prev, rules: newRules }));
    }
  };

  const addBlock = () => {
    const nextBlockLetter = String.fromCharCode(65 + blocks.length);
    setBlocks([...blocks, {
      name: nextBlockLetter,
      floors: [{ number: 1, roomsCount: 20, capacity: 2, gender: 'mixed' }]
    }]);
  };

  const removeBlock = (index) => {
    if (blocks.length > 1) {
      setBlocks(blocks.filter((_, i) => i !== index));
    }
  };

  const addFloor = (blockIndex) => {
    const newBlocks = [...blocks];
    const block = newBlocks[blockIndex];
    const nextFloor = Math.max(...block.floors.map(f => f.number), 0) + 1;
    block.floors.push({
      number: nextFloor,
      roomsCount: 20,
      capacity: 2,
      gender: 'mixed'
    });
    setBlocks(newBlocks);
  };

  const removeFloor = (blockIndex, floorIndex) => {
    const newBlocks = [...blocks];
    if (newBlocks[blockIndex].floors.length > 1) {
      newBlocks[blockIndex].floors = newBlocks[blockIndex].floors.filter((_, i) => i !== floorIndex);
      setBlocks(newBlocks);
    }
  };

  const updateFloorConfig = (blockIndex, floorIndex, field, value) => {
    const newBlocks = [...blocks];
    newBlocks[blockIndex].floors[floorIndex][field] = value;
    setBlocks(newBlocks);
  };

  const calculateTotalRooms = () => {
    return blocks.reduce((total, block) => {
      return total + block.floors.reduce((sum, floor) => sum + floor.roomsCount, 0);
    }, 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMessage('');

    try {
      if (uploadedImages.length === 0) {
        setError('Please upload at least one image');
        setLoading(false);
        return;
      }

      // Images will be uploaded after hostel creation
      const images = [];

      // Prepare amenities array
      const amenities = selectedAmenities.map(amenity => ({
        name: amenity.name,
        icon: amenity.icon,
        description: `${amenity.name} available`
      }));

      // Filter out empty rules
      const rules = formData.rules.filter(rule => rule.trim() !== '');

      const hostelData = {
        name: formData.name,
        description: formData.description,
        location: formData.location,
        totalRooms: calculateTotalRooms(),
        associated_school: formData.associated_school,
        use_semester_pricing: formData.use_semester_pricing,
        price_per_room: {
          semester: formData.use_semester_pricing ? (parseFloat(formData.price_per_room.semester) || 0) : 0,
          yearly: parseFloat(formData.price_per_room.yearly) || 0,
          currency: formData.price_per_room.currency || 'GHS'
        },
        contact_info: formData.contact_info,
      payment_info: formData.payment_info,
        amenities,
        images,
        rules,
        structure: { blocks }
      };

      const response = await api.post('/hostels/with-structure', hostelData);

      if (response.data.success) {
        const hostel = response.data.data?.hostel || response.data.data;
        const hostelId = hostel?._id || hostel?.id;

        try {
          await uploadImagesToServer(hostelId);
        } catch (uploadError) {
          console.error('Error uploading images:', uploadError);
          setError('Hostel created but images failed to upload. Please try adding images again.');
          setLoading(false);
          return;
        }

        setSuccessMessage(`Hostel and ${calculateTotalRooms()} rooms created successfully!`);
        
        // Reset form after short delay
        setTimeout(() => {
          if (onSuccess) {
            onSuccess(hostel);
          }
        }, 2000);
      }
    } catch (err) {
      console.error('Error adding hostel:', err);
      setError(err.response?.data?.message || 'Failed to add hostel. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-8 py-6">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-3xl font-bold">Add Hostel and Rooms</h2>
              <p className="text-blue-100 mt-2">Create your hostel with blocks, floors, and rooms in one go</p>
            </div>
            {onCancel && (
              <button
                onClick={onCancel}
                className="text-white hover:bg-white hover:bg-opacity-20 rounded-full p-2 transition-all duration-200"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>

        <div className="p-8">
          {/* Success Message */}
          {successMessage && (
            <div className="mb-6 bg-green-50 border border-green-200 rounded-lg p-4 animate-fade-in">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <svg className="h-6 w-6 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="ml-3">
                  <p className="text-green-800 font-medium">{successMessage}</p>
                  <p className="text-green-600 text-sm mt-1">Redirecting...</p>
                </div>
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 animate-fade-in">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <svg className="h-6 w-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="ml-3">
                  <p className="text-red-800 font-medium">{error}</p>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Basic Information */}
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200">
              <div className="flex items-center mb-4">
                <div className="bg-blue-100 rounded-lg p-2 mr-3">
                  <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-gray-900">Basic Information</h3>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Hostel Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                    placeholder="e.g., Sunshine Hostel"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Description <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    required
                    rows={5}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                    placeholder="Describe your hostel, its features, and what makes it special..."
                  />
                  <p className="mt-1 text-xs text-gray-500">Maximum 1000 characters</p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Associated School/University
                  </label>
                  <div className="space-y-2">
                    <input
                      type="search"
                      value={universitySearch}
                      onChange={(e) => setUniversitySearch(e.target.value)}
                      placeholder="Quick search universities"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 text-sm"
                    />
                    <select
                      name="associated_school"
                      value={formData.associated_school}
                      onChange={handleChange}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                    >
                      <option value="">Select School (Optional)</option>
                      {(filteredUniversities.length ? filteredUniversities : GHANA_UNIVERSITIES).map((school) => (
                        <option key={school} value={school}>
                          {school}
                        </option>
                      ))}
                    </select>
                    {filteredUniversities.length === 0 && (
                      <p className="text-xs text-gray-500">
                        No matches found. Try a different keyword or leave blank if not listed.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Pricing Information */}
            <div className="bg-gradient-to-br from-green-50 to-blue-50 rounded-lg p-6 border border-green-200 shadow-sm hover:shadow-md transition-shadow duration-200">
              <div className="flex items-center mb-4">
                <div className="bg-green-100 rounded-lg p-2 mr-3">
                  <svg className="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-gray-900">Pricing Information</h3>
              </div>
              
              {/* Semester Pricing Toggle */}
              <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <label className="flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.use_semester_pricing}
                        onChange={(e) => setFormData(prev => ({ ...prev, use_semester_pricing: e.target.checked }))}
                        className="sr-only"
                      />
                      <div className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${formData.use_semester_pricing ? 'bg-blue-600' : 'bg-gray-300'}`}>
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${formData.use_semester_pricing ? 'translate-x-6' : 'translate-x-1'}`} />
                      </div>
                      <div className="ml-3">
                        <span className="text-sm font-semibold text-gray-900">Include Semester Pricing</span>
                        <p className="text-xs text-gray-600 mt-0.5">
                          {formData.use_semester_pricing 
                            ? 'Semester and yearly pricing will be available' 
                            : 'Only yearly pricing will be used (default for most hostels)'}
                        </p>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              <div className={`grid grid-cols-1 md:grid-cols-${formData.use_semester_pricing ? '3' : '2'} gap-4`}>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Currency <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="price_per_room.currency"
                    value={formData.price_per_room.currency}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                  >
                    <option value="GHS">GHS (Ghanaian Cedis)</option>
                    <option value="USD">USD (US Dollars)</option>
                  </select>
                </div>

                {formData.use_semester_pricing && (
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Semester Price per Room <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-3 text-gray-500 font-semibold">
                        {formData.price_per_room.currency === 'GHS' ? '₵' : '$'}
                      </span>
                      <input
                        type="number"
                        name="price_per_room.semester"
                        value={formData.price_per_room.semester}
                        onChange={handleChange}
                        required={formData.use_semester_pricing}
                        min="0"
                        step="0.01"
                        className="w-full pl-14 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Yearly Price per Room <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-gray-500 font-semibold">
                      {formData.price_per_room.currency === 'GHS' ? '₵' : '$'}
                    </span>
                    <input
                      type="number"
                      name="price_per_room.yearly"
                      value={formData.price_per_room.yearly}
                      onChange={handleChange}
                      required
                      min="0"
                      step="0.01"
                      className="w-full pl-14 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                      placeholder="0.00"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Location Information */}
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200">
              <div className="flex items-center mb-4">
                <div className="bg-purple-100 rounded-lg p-2 mr-3">
                  <svg className="h-6 w-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-gray-900">Location</h3>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Street Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="location.address"
                    value={formData.location.address}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                    placeholder="e.g., 123 Main Street, Near University"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      City <span className="text-red-500">*</span>
                    </label>
                  <div className="space-y-2">
                    <input
                      type="search"
                      value={citySearch}
                      onChange={(e) => setCitySearch(e.target.value)}
                      placeholder="Quick search cities"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 text-sm"
                    />
                    <select
                      name="location.city"
                      value={formData.location.city}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                    >
                      <option value="">Select City</option>
                      {(filteredCities.length ? filteredCities : GHANA_CITIES).map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                    {filteredCities.length === 0 && (
                      <p className="text-xs text-gray-500">
                        No city found. Clear the search or pick the closest major city.
                      </p>
                    )}
                  </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      State/Region <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="location.state"
                      value={formData.location.state}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                      placeholder="e.g., Greater Accra"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Contact Information */}
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200">
              <div className="flex items-center mb-4">
                <div className="bg-indigo-100 rounded-lg p-2 mr-3">
                  <svg className="h-6 w-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-gray-900">Contact Information</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Phone Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    name="contact_info.phone"
                    value={formData.contact_info.phone}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                    placeholder="e.g., 0241234567 or +233241234567"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Enter 10-15 digits (can include spaces or dashes)
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    name="contact_info.email"
                    value={formData.contact_info.email}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                    placeholder="e.g., contact@hostel.com"
                  />
                </div>
              </div>
            </div>

            {/* Payment Information */}
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200">
              <div className="flex items-center mb-4">
                <div className="bg-teal-100 rounded-lg p-2 mr-3">
                  <svg className="h-6 w-6 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.05 0-2.05.42-2.828 1.172A3.996 3.996 0 008 12c0 1.06.422 2.078 1.172 2.828A3.996 3.996 0 0012 16c1.06 0 2.078-.422 2.828-1.172A3.996 3.996 0 0016 12a3.996 3.996 0 00-1.172-2.828A3.996 3.996 0 0012 8zm0 0V4m0 4c1.178 0 2.31.467 3.142 1.298C15.973 14.03 20 15 20 15s-4.027.97-4.858 3.702A4.49 4.49 0 0012 20a4.49 4.49 0 00-3.142-1.298C8.027 15.97 4 15 4 15s4.027-.97 4.858-3.702A4.49 4.49 0 0112 8z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Payment Details</h3>
                  <p className="text-sm text-gray-600">Share how students should make payments</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    name="payment_info.bank_name"
                    value={formData.payment_info.bank_name}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                    placeholder="e.g., GCB Bank"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Account Name
                  </label>
                  <input
                    type="text"
                    name="payment_info.account_name"
                    value={formData.payment_info.account_name}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                    placeholder="Account holder's name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Account Number
                  </label>
                  <input
                    type="text"
                    name="payment_info.account_number"
                    value={formData.payment_info.account_number}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                    placeholder="e.g., 1234567890"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Mobile Money Number
                  </label>
                  <input
                    type="text"
                    name="payment_info.mobile_money"
                    value={formData.payment_info.mobile_money}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                    placeholder="e.g., +233 24 XXX XXXX"
                  />
                </div>
              </div>
              <div className="mt-4">
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Additional Payment Instructions
                </label>
                <textarea
                  name="payment_info.instructions"
                  value={formData.payment_info.instructions}
                  onChange={handleChange}
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                  placeholder="Provide any extra instructions students should know before paying (optional)"
                />
              </div>
            </div>

            {/* Block Configuration */}
            <div className="bg-gradient-to-br from-purple-50 to-blue-50 rounded-lg p-6 border border-purple-200 shadow-sm hover:shadow-md transition-shadow duration-200">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center">
                  <div className="bg-purple-100 rounded-lg p-2 mr-3">
                    <svg className="h-6 w-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                  <h3 className="text-xl font-bold text-gray-900">Hostel Rooms / Block Configuration</h3>
                </div>
                <button
                  type="button"
                  onClick={addBlock}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 font-medium flex items-center gap-2 transition-all"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Add Block
                </button>
              </div>

              {blocks.map((block, blockIndex) => (
                <div key={blockIndex} className="mb-6 bg-white rounded-lg border-2 border-gray-200 p-4">
                  <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center gap-3">
                      <h4 className="text-lg font-bold text-gray-900">Block {block.name}</h4>
                      {blocks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeBlock(blockIndex)}
                          className="text-red-600 hover:text-red-800"
                        >
                          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => addFloor(blockIndex)}
                      className="text-blue-600 hover:text-blue-800 font-medium text-sm flex items-center gap-1"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      Add Floor
                    </button>
                  </div>

                  <div className="space-y-3">
                    {block.floors.map((floor, floorIndex) => (
                      <div key={floorIndex} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                        <div className="flex justify-between items-center mb-3">
                          <span className="font-semibold text-gray-800">Floor {floor.number}</span>
                          {block.floors.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeFloor(blockIndex, floorIndex)}
                              className="text-red-600 hover:text-red-800 text-sm"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-xs text-gray-600 mb-1">Rooms Count</label>
                            <input
                              type="number"
                              min="1"
                              max="50"
                              value={floor.roomsCount}
                              onChange={(e) => updateFloorConfig(blockIndex, floorIndex, 'roomsCount', parseInt(e.target.value))}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-gray-600 mb-1">Capacity per Room</label>
                            <select
                              value={floor.capacity}
                              onChange={(e) => updateFloorConfig(blockIndex, floorIndex, 'capacity', parseInt(e.target.value))}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                            >
                              <option value="1">1 person</option>
                              <option value="2">2 persons</option>
                              <option value="3">3 persons</option>
                              <option value="4">4 persons</option>
                              <option value="5">5+ persons</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs text-gray-600 mb-1">Gender</label>
                            <select
                              value={floor.gender}
                              onChange={(e) => updateFloorConfig(blockIndex, floorIndex, 'gender', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                            >
                              <option value="male">Male</option>
                              <option value="female">Female</option>
                              <option value="mixed">Mixed</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Summary */}
            <div className="bg-green-50 rounded-lg p-6 border-2 border-green-300 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <svg className="h-8 w-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
                <h3 className="text-xl font-bold text-gray-900">Quick Summary</h3>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-lg p-4 border border-green-200">
                  <div className="text-3xl font-bold text-green-600">{blocks.length}</div>
                  <div className="text-sm text-gray-600">Blocks</div>
                </div>
                <div className="bg-white rounded-lg p-4 border border-green-200">
                  <div className="text-3xl font-bold text-blue-600">{blocks.reduce((sum, b) => sum + b.floors.length, 0)}</div>
                  <div className="text-sm text-gray-600">Total Floors</div>
                </div>
                <div className="bg-white rounded-lg p-4 border border-green-200">
                  <div className="text-3xl font-bold text-purple-600">{calculateTotalRooms()}</div>
                  <div className="text-sm text-gray-600">Total Rooms</div>
                </div>
                <div className="bg-white rounded-lg p-4 border border-green-200">
                  <div className="text-2xl font-bold text-orange-600">
                    {formData.price_per_room.currency === 'GHS' ? '₵' : '$'}
                    {formData.use_semester_pricing 
                      ? (formData.price_per_room.semester || 0)
                      : (formData.price_per_room.yearly || 0)}
                  </div>
                  <div className="text-sm text-gray-600">
                    {formData.use_semester_pricing ? 'Per Semester' : 'Per Year'}
                  </div>
                </div>
              </div>
            </div>

            {/* Amenities */}
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200">
              <div className="flex items-center mb-4">
                <div className="bg-yellow-100 rounded-lg p-2 mr-3">
                  <svg className="h-6 w-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Amenities</h3>
                  <p className="text-sm text-gray-600">Select all available amenities</p>
                </div>
              </div>
              
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {AMENITIES_LIST.map(amenity => (
                  <button
                    key={amenity.id}
                    type="button"
                    onClick={() => handleAmenityToggle(amenity)}
                    className={`p-4 rounded-lg border-2 transition-all duration-200 transform hover:scale-105 ${
                      selectedAmenities.find(a => a.id === amenity.id)
                        ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-md'
                        : 'border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:shadow'
                    }`}
                  >
                    <div className="text-3xl mb-2">{amenity.icon}</div>
                    <div className="text-xs font-semibold text-center">{amenity.name}</div>
                  </button>
                ))}
              </div>
              {selectedAmenities.length > 0 && (
                <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-blue-700 font-medium">
                    ✓ {selectedAmenities.length} {selectedAmenities.length === 1 ? 'amenity' : 'amenities'} selected
                  </p>
                </div>
              )}
            </div>

            {/* Images */}
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200">
              <div className="flex items-center mb-4">
                <div className="bg-pink-100 rounded-lg p-2 mr-3">
                  <svg className="h-6 w-6 text-pink-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Images</h3>
                  <p className="text-sm text-gray-600">Upload images of your hostel (first image will be the primary/profile image)</p>
                </div>
              </div>
              
              <div>
                {uploadedImages.length === 0 && (
                  <p className="text-sm text-red-600 mb-2">* At least one image is required</p>
                )}
                <label className="block mb-2">
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileUpload}
                    disabled={uploadingImages}
                    className="hidden"
                    id="hostel-images-upload"
                    required={uploadedImages.length === 0}
                  />
                  <div className="w-full px-4 py-6 border-2 border-dashed border-gray-300 rounded-lg text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-all duration-200">
                    {uploadingImages ? (
                      <div className="flex items-center justify-center gap-2">
                        <svg className="animate-spin h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span className="text-blue-600 font-medium">Uploading...</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <svg className="h-8 w-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                        <span className="text-gray-600 font-medium">Click to upload or take photos</span>
                        <span className="text-xs text-gray-500">PNG, JPG, GIF, WebP up to 5MB each</span>
                      </div>
                    )}
                  </div>
                </label>

                {uploadedImages.length > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                    {uploadedImages.map((img, index) => (
                      <div key={index} className="relative group">
                        {index === 0 && (
                          <span className="absolute -top-2 -left-2 bg-blue-500 text-white text-xs px-2 py-0.5 rounded-full font-semibold z-10">
                            Primary
                          </span>
                        )}
                        <img
                          src={img.preview}
                          alt={img.name}
                          className="w-full h-32 object-cover rounded-lg border-2 border-gray-200"
                        />
                        <button
                          type="button"
                          onClick={() => removeUploadedImage(index)}
                          className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                        <p className="text-xs text-gray-500 mt-1 truncate">{img.name}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Rules */}
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200">
              <div className="flex items-center mb-4">
                <div className="bg-red-100 rounded-lg p-2 mr-3">
                  <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Hostel Rules</h3>
                  <p className="text-sm text-gray-600">Add any rules or regulations (Optional)</p>
                </div>
              </div>
              
              <div className="space-y-3">
                {formData.rules.map((rule, index) => (
                  <div key={index} className="flex gap-2">
                    <input
                      type="text"
                      value={rule}
                      onChange={(e) => handleRuleChange(index, e.target.value)}
                      className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                      placeholder="e.g., No smoking in rooms"
                    />
                    {formData.rules.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRuleField(index)}
                        className="px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                ))}
                
                <button
                  type="button"
                  onClick={addRuleField}
                  className="w-full px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg text-blue-600 hover:border-blue-400 hover:bg-blue-50 font-medium flex items-center justify-center gap-2 transition-all duration-200"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Add Another Rule
                </button>
              </div>
            </div>

            {/* Submit Buttons */}
            <div className="flex gap-4 pt-6 border-t border-gray-200">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="flex-1 px-6 py-4 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold transition-all duration-200 transform hover:scale-105"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={loading}
                className="flex-1 px-6 py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 font-semibold transition-all duration-200 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none shadow-lg hover:shadow-xl flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Creating Hostel & Rooms...
                  </>
                ) : (
                  <>
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Add Hostel and Rooms
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* CSS Animations */}
      <style jsx>{`
        @keyframes fade-in {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .animate-fade-in {
          animation: fade-in 0.3s ease-out;
        }
      `}</style>
    </div>
  );
};

export default AddHostelAndRooms;
