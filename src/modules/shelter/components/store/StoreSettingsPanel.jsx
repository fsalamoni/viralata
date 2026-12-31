/** Ajustes da loja: formas de pagar, apresentação, regras e contato. Publicar fica no topo da loja. */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useStoreMutations, useStoreSettings } from '@/modules/shelter/hooks/useShelterStore';
import { Field, QueryState, Section, run } from '@/modules/shelter/components/operations/shared';

function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3">
      <span>
        <span className="block text-sm font-medium text-foreground">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </label>
  );
}

function SettingsForm({ clubId, actor, settings }) {
  const { saveSettings } = useStoreMutations(clubId);
  const [f, setF] = useState(settings);
  const put = (key) => (value) => setF((prev) => ({ ...prev, [key]: value }));
  const text = (id, key, props) => ({ id, value: f[key] || '', onChange: (e) => put(key)(e.target.value), ...props });

  async function submit(e) {
    e.preventDefault();
    // Publicada ou não vem do que está salvo: o botão do topo pode ter mudado isso depois que o formulário abriu.
    const payload = { ...f, enabled: true, public_visible: settings.public_visible, accepts_pix: Boolean(f.pix_key?.trim()) };
    await run(saveSettings, { actor, payload }, 'Ajustes salvos.');
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Section title="Como as pessoas pagam" description="O dinheiro vai direto para o abrigo, sem passar pela Viralata.">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="s-pix" label="Chave Pix" hint="A pessoa vê a chave quando você confirma o pedido.">
              <Input {...text('s-pix', 'pix_key', { maxLength: 200, placeholder: 'CNPJ, e-mail, telefone ou aleatória' })} />
            </Field>
            <Field id="s-pix-name" label="Nome de quem recebe"><Input {...text('s-pix-name', 'pix_name', { maxLength: 160 })} /></Field>
          </div>
          <Field id="s-link" label="Link de pagamento (opcional)" hint="Mercado Pago, PagBank ou outro que o abrigo já use.">
            <Input {...text('s-link', 'external_checkout_url', { type: 'url', maxLength: 500, placeholder: 'https://' })} />
          </Field>
          <Toggle label="Pagar na retirada" hint="Dinheiro ou cartão, para quem busca no abrigo." checked={Boolean(f.accepts_cash_on_pickup)} onChange={put('accepts_cash_on_pickup')} />
          <Toggle label="Combinar o pagamento" hint="Vocês acertam pelo WhatsApp ou e-mail." checked={f.accepts_to_arrange !== false} onChange={put('accepts_to_arrange')} />
        </div>
      </Section>

      <Section title="Apresentação" description="Aparece no topo da loja.">
        <div className="space-y-4">
          <Field id="s-headline" label="Título"><Input {...text('s-headline', 'headline', { maxLength: 160, placeholder: 'Ex.: Cada compra vira ração' })} /></Field>
          <Field id="s-about" label="Sobre a loja"><Textarea {...text('s-about', 'about', { rows: 2, maxLength: 2000 })} /></Field>
        </div>
      </Section>

      <Section title="Regras e contato" description="Aparecem em cada produto.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="s-shipping" label="Envio e retirada"><Textarea {...text('s-shipping', 'shipping_policy', { rows: 3, maxLength: 2000, placeholder: 'Dias de envio, horário para retirar' })} /></Field>
          <Field id="s-return" label="Trocas e devoluções"><Textarea {...text('s-return', 'return_policy', { rows: 3, maxLength: 2000 })} /></Field>
          <Field id="s-whatsapp" label="WhatsApp da loja"><Input {...text('s-whatsapp', 'contact_whatsapp', { inputMode: 'tel', maxLength: 40, placeholder: '(11) 90000-0000' })} /></Field>
          <Field id="s-email" label="E-mail da loja"><Input {...text('s-email', 'contact_email', { type: 'email', maxLength: 160 })} /></Field>
        </div>
      </Section>
      <Button type="submit" className="w-full sm:w-auto" disabled={saveSettings.isPending}>{saveSettings.isPending ? 'Salvando…' : 'Salvar ajustes'}</Button>
    </form>
  );
}

export default function StoreSettingsPanel({ clubId, actor }) {
  const settings = useStoreSettings(clubId);
  return (
    <QueryState queries={[settings]} what="os ajustes">
      {() => <SettingsForm clubId={clubId} actor={actor} settings={settings.data} />}
    </QueryState>
  );
}
