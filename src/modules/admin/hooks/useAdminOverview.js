import { useQuery } from '@tanstack/react-query';
import { getAdminOverview } from '../services/adminService';

export function useAdminOverview(enabled) {
  return useQuery({ queryKey: ['adminOverview'], queryFn: getAdminOverview, enabled });
}
