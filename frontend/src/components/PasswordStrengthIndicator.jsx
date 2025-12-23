import React from 'react';

const PasswordStrengthIndicator = ({ password, onValidationChange }) => {
  // Password requirements checks
  const requirements = [
    {
      id: 'length',
      label: 'At least 6 characters',
      test: (pwd) => pwd.length >= 6
    },
    {
      id: 'letter',
      label: 'At least one letter',
      test: (pwd) => /[a-zA-Z]/.test(pwd)
    },
    {
      id: 'number',
      label: 'At least one number',
      test: (pwd) => /[0-9]/.test(pwd)
    },
    {
      id: 'uppercase',
      label: 'At least one uppercase letter',
      test: (pwd) => /[A-Z]/.test(pwd)
    },
    {
      id: 'special',
      label: 'At least one special character (!@#$%^&*)',
      test: (pwd) => {
        // Check for special characters - brackets at end, forward slash unescaped to avoid warnings
        return /[!@#$%^&*()_+\-={};':"\\|,.<>/?[\]]/.test(pwd);
      }
    }
  ];

  const getRequirementStatus = (requirement) => {
    if (!password) return 'pending';
    return requirement.test(password) ? 'met' : 'pending';
  };

  // Calculate how many requirements are met
  const metRequirements = requirements.filter(req => getRequirementStatus(req) === 'met').length;
  const isValid = metRequirements >= 4; // At least 4 out of 5 requirements must be met

  // Notify parent component of validation status
  React.useEffect(() => {
    if (onValidationChange) {
      onValidationChange(isValid, metRequirements);
    }
  }, [isValid, metRequirements, onValidationChange]);

  return (
    <div className="mt-2 space-y-2">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-medium text-gray-600">Password Requirements:</div>
        {password && (
          <div className={`text-xs font-semibold ${
            isValid ? 'text-green-600' : 'text-orange-600'
          }`}>
            {metRequirements}/5 requirements met
          </div>
        )}
      </div>
      <div className="space-y-1.5">
        {requirements.map((requirement) => {
          const status = getRequirementStatus(requirement);
          const isMet = status === 'met';
          
          return (
            <div
              key={requirement.id}
              className={`flex items-center text-xs transition-all duration-200 ${
                isMet ? 'text-green-600' : 'text-gray-500'
              }`}
            >
              <div className={`flex-shrink-0 mr-2 transition-all duration-200 ${
                isMet ? 'text-green-500' : 'text-gray-400'
              }`}>
                {isMet ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                )}
              </div>
              <span className={isMet ? 'font-medium' : ''}>{requirement.label}</span>
            </div>
          );
        })}
      </div>
      {password && !isValid && (
        <div className="mt-3 p-2 bg-orange-50 border border-orange-200 rounded-lg">
          <p className="text-xs text-orange-700">
            <strong>⚠️ Password too weak:</strong> Please meet at least 4 out of 5 requirements to continue.
          </p>
        </div>
      )}
      {password && isValid && (
        <div className="mt-3 p-2 bg-green-50 border border-green-200 rounded-lg">
          <p className="text-xs text-green-700">
            <strong>✅ Password strength acceptable:</strong> You can proceed with registration.
          </p>
        </div>
      )}
    </div>
  );
};

export default PasswordStrengthIndicator;

