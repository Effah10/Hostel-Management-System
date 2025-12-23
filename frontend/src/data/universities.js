// Centralized universities list for homepage and chatbot logic
export const universities = [
  { code: 'knust', name: 'KNUST', fullName: 'Kwame Nkrumah University of Science and Technology', status: 'Active', logo: '🎓' },
  { code: 'umat', name: 'UMaT', fullName: 'University of Mines and Technology', status: 'Active', logo: '🏛️' },
  { code: 'uog', name: 'UoG', fullName: 'University of Ghana', status: 'Active', logo: '🏫' },
  { code: 'upsa', name: 'UPSA', fullName: 'University of Professional Studies, Accra', status: 'Active', logo: '📊' },
  { code: 'ucc', name: 'UCC', fullName: 'University of Cape Coast', status: 'Active', logo: '🏖️' },
  { code: 'uew', name: 'UEW', fullName: 'University of Education, Winneba', status: 'Active', logo: '📚' },
  { code: 'uds', name: 'UDS', fullName: 'University for Development Studies', status: 'Active', logo: '🌱' },
  { code: 'uenr', name: 'UENR', fullName: 'University of Energy and Natural Resources', status: 'Active', logo: '⚡' },
  { code: 'ttu', name: 'TTU', fullName: 'Takoradi Technical University', status: 'Active', logo: '⚙️' },
  { code: 'ktu', name: 'KTU', fullName: 'Koforidua Technical University', status: 'Active', logo: '🔧' },
  { code: 'htu', name: 'HTU', fullName: 'Ho Technical University', status: 'Active', logo: '🏗️' },
  { code: 'atu', name: 'ATU', fullName: 'Accra Technical University', status: 'Active', logo: '🏢' }
];

export const universityLookup = (() => {
  const map = new Map();
  universities.forEach(u => {
    map.set(u.code.toLowerCase(), u);
    map.set(u.name.toLowerCase(), u);
    map.set(u.fullName.toLowerCase(), u);
  });
  return map;
})();


