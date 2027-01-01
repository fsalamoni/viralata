/**
 * Preferências e conta (`/preferencias`): avisos, aparência, baixar os dados e
 * excluir a conta. A rota já exige login (ProtectedRoute).
 */
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { AdoptionSwitch } from '@/components/AdoptionSwitch';
import { AppearanceSettings } from '@/components/AppearanceSettings';
import { Seo } from '@/components/Seo';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useAdoption } from '@/core/hooks/useAdoption';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { downloadDataExport, exportMyData } from '@/core/services/dataExportService';
import { deleteMyAccount } from '@/core/services/deleteAccountService';
import { setNotificationPrefs, subscribeNotificationPrefs } from '@/core/services/notificationPrefsService';
import { PushToggle } from '@/modules/notifications/components/PushToggle';

/** Valem para o celular e para o e-mail (functions/notificationDelivery.js). */
const NOTICES = [
  ['interest_received', 'Pedidos para adotar um pet meu'],
  ['interest_accepted', 'Meu pedido avançou'],
  ['interest_rejected', 'Meu pedido não foi aceito'],
  ['chat_message', 'Mensagens novas'],
  ['adoption_completed', 'Adoção concluída'],
];

function Section({ id, title, description, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="scroll-mt-24 space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6">
      <div>
        <h2 id={`${id}-titulo`} className="text-lg font-bold">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function NoticeSwitch({ label, checked, onChange }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 py-2 text-sm font-medium">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </label>
  );
}

function Notices({ uid }) {
  const [prefs, setPrefs] = useState(null);
  useEffect(() => (uid ? subscribeNotificationPrefs(uid, setPrefs) : undefined), [uid]);

  const change = (key) => async (value) => {
    setPrefs((p) => ({ ...p, [key]: value }));
    try {
      await setNotificationPrefs(uid, { [key]: value });
    } catch {
      setPrefs((p) => ({ ...p, [key]: !value }));
      toast.error('Não foi possível salvar. Tente de novo.');
    }
  };

  return (
    <Section id="avisos" title="Avisos" description="O sininho do Viralata mostra tudo. Escolha o que também chega fora dele.">
      <PushToggle uid={uid} />
      {!prefs ? <Skeleton className="h-48 rounded-xl" /> : (
        <div className="divide-y divide-border">
          <NoticeSwitch label="Receber por e-mail" checked={prefs.email_notifications} onChange={change('email_notifications')} />
          {NOTICES.map(([key, label]) => (
            <NoticeSwitch key={key} label={label} checked={prefs[key]} onChange={change(key)} />
          ))}
        </div>
      )}
    </Section>
  );
}

function Account({ user, signOut }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(null);

  const handleExport = async () => {
    setBusy('export');
    try {
      const data = await exportMyData(user.uid);
      downloadDataExport(data);
      if (data.nao_incluido.length) toast.warning('Arquivo baixado, mas algumas partes não vieram. Tente de novo mais tarde.');
      else toast.success('Arquivo baixado.');
    } catch (err) {
      console.error('Export falhou:', err);
      toast.error('Não foi possível baixar agora. Tente de novo em instantes.');
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async () => {
    const ok = await confirmDialog({
      title: 'Excluir sua conta?',
      description: 'Não dá para desfazer. Seu nome, foto, contatos e cidade são apagados e você perde o acesso aos seus pedidos de adoção.',
      confirmLabel: 'Sim, excluir minha conta',
      destructive: true,
    });
    if (!ok) return;
    setBusy('delete');
    try {
      await deleteMyAccount(user);
      await signOut();
      navigate('/');
    } catch (err) {
      console.error('Delete account failed:', err);
      toast.error({
        'auth/requires-recent-login': 'Por segurança, saia da conta, entre de novo e repita a exclusão em seguida. Nada foi apagado ainda.',
        'account/only-shelter-admin': `${err.message} Antes de excluir a conta, passe a administração a outra pessoa na equipe do abrigo ou exclua o abrigo nas configurações dele. Nada foi apagado ainda.`,
      }[err?.code] || 'Não foi possível excluir a conta. Tente de novo.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Section id="conta" title="Seus dados e sua conta">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          Baixe um arquivo com o que guardamos sobre você: perfil, adoções, mensagens, avaliações e configurações.
        </p>
        <Button variant="outline" onClick={handleExport} disabled={Boolean(busy)}>
          <Download className="h-4 w-4" aria-hidden="true" />{busy === 'export' ? 'Preparando…' : 'Baixar meus dados'}
        </Button>
      </div>
      <div id="excluir-conta" className="scroll-mt-24 space-y-2 border-t border-border pt-4">
        <h3 className="font-bold text-destructive">Excluir conta</h3>
        <p className="text-sm text-muted-foreground">
          Não dá para desfazer. Seu nome, foto, contatos e cidade são apagados na hora. O que você
          publicou ou combinou com outras pessoas pode continuar aparecendo para elas.
        </p>
        <Button variant="destructive" onClick={handleDelete} disabled={Boolean(busy)}>
          <Trash2 className="h-4 w-4" aria-hidden="true" />{busy === 'delete' ? 'Excluindo…' : 'Excluir minha conta'}
        </Button>
      </div>
    </Section>
  );
}

export default function Preferences() {
  const { user, signOut } = useAuth();
  const { optional } = useAdoption();
  const { hash } = useLocation();

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash]);

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 pb-12 sm:px-6" data-testid="preferences-page">
      <Seo title="Preferências e conta — Viralata" description="Avisos, aparência, seus dados e sua conta." />
      <Link to="/perfil" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />Meu perfil
      </Link>
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Preferências e conta</h1>
      <Notices uid={user?.uid} />
      {optional && (
        <Section id="adocao" title="Adoção" description="Desligada, o menu fica sem feed, favoritos e radar. Seus pedidos já enviados continuam valendo.">
          <AdoptionSwitch />
        </Section>
      )}
      <Section id="aparencia" title="Aparência"><AppearanceSettings /></Section>
      <Account user={user} signOut={signOut} />
    </div>
  );
}
