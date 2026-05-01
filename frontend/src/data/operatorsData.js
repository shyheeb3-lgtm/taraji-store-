// Mock data for operators (users who will use the app)
let operators = [
  { id: "1", name: "Ahmed Ben Ali", email: "ahmed.benali@example.com", username: "ahmed", password: "password123", role: "operator", status: "active", createdAt: "2026-01-15T10:00:00" },
  { id: "2", name: "Fatima Trabelsi", email: "fatima.trabelsi@example.com", username: "fatima", password: "password123", role: "operator", status: "active", createdAt: "2026-01-16T11:30:00" },
  { id: "3", name: "Mohamed Hammami", email: "mohamed.hammami@example.com", username: "mohamed", password: "password123", role: "operator", status: "inactive", createdAt: "2026-01-17T09:15:00" },
  { id: "4", name: "Salma Khelifi", email: "salma.khelifi@example.com", username: "salma", password: "password123", role: "operator", status: "active", createdAt: "2026-01-18T14:20:00" },
];

// Get all operators
export const getOperators = () => [...operators];

// Get operator by ID
export const getOperatorById = (id) => operators.find((op) => op.id === id);

// Get operator by username
export const getOperatorByUsername = (username) => operators.find((op) => op.username === username);

// Get operator by email
export const getOperatorByEmail = (email) => operators.find((op) => op.email === email);

// Add new operator
export const addOperator = (operatorData) => {
  const newOperator = {
    id: String(Date.now()),
    ...operatorData,
    createdAt: new Date().toISOString(),
  };
  operators.push(newOperator);
  return newOperator;
};

// Update operator
export const updateOperator = (id, updatedData) => {
  const index = operators.findIndex((op) => op.id === id);
  if (index !== -1) {
    operators[index] = { ...operators[index], ...updatedData };
    return operators[index];
  }
  return null;
};

// Delete operator
export const deleteOperator = (id) => {
  const index = operators.findIndex((op) => op.id === id);
  if (index !== -1) {
    operators.splice(index, 1);
    return true;
  }
  return false;
};
