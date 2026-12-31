/** Admin › Histórico: quem fez o quê na plataforma. */
import { AuditLogTable } from '@/components/AuditLogTable';
import AdminPage from '../components/AdminPage';

export default function AdminAuditLog() {
  return (
    <AdminPage title="Histórico de ações" description="Quem fez o quê, e quando.">
      <AuditLogTable />
    </AdminPage>
  );
}
