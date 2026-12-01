import { useSelector } from 'react-redux';

export const useAuth = () => {
  const { user, employee, isAuthenticated, isInitialized } = useSelector((state) => state.auth);
  return {
    user,
    employee,
    role: user?.role || null,
    isAuthenticated,
    isInitialized,
  };
};

export default useAuth;
