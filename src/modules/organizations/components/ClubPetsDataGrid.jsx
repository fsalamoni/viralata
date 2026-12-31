/**
 * Pets do abrigo: a lista para o dia a dia e a planilha para corrigir vários de
 * uma vez, com importação e exportação (.xlsx, .csv, .json; `domain/petImport.js`).
 * Com `canManage` falso fica só a lista, sem edição.
 */
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Camera, Download, Loader2, PlusCircle, Trash2, Upload, UploadCloud } from 'lucide-react';
import { useMyPets, useUpdatePet, useCreatePet, useDeletePet } from '@/modules/pets/hooks/usePets';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { uploadImage } from '@/core/services/storageService';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge } from '@/components/ui/badge';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { cn } from '@/core/lib/utils';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import PetsOpsTable from './PetsOpsTable';
import {
  buildPetImportWorkbook, readImportFile, validateAndMapRows,
} from '@/modules/organizations/domain/petImport';
import { SIZE_LABEL, SPECIES_LABEL, STATUS_LABEL, petDisplayName } from '@/modules/pets/domain/petSummary';
import { plural } from '@/core/utils/plural';

const SELECT_COLUMNS = [
  { field: 'species', label: 'Espécie', options: { ...SPECIES_LABEL, other: 'Outro' }, width: 'w-28' },
  { field: 'size', label: 'Porte', options: SIZE_LABEL, width: 'w-28' },
  { field: 'status', label: 'Situação', options: STATUS_LABEL, width: 'w-36' },
];
const TEXT_COLUMNS = [
  { field: 'name', label: 'Nome', width: 'w-36' },
  { field: 'breed', label: 'Raça', width: 'w-32' },
  { field: 'city', label: 'Cidade', width: 'w-32' },
];

function PhotoCell({ pet, uid }) {
  const inputRef = useRef(null);
  const updatePet = useUpdatePet();
  const [uploading, setUploading] = useState(false);

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await uploadImage(file, { uid, folder: 'pets' });
      await updatePet.mutateAsync({ petId: pet.id, updates: { photos: [url, ...(pet.photos || []).slice(1)] } });
    } catch {
      toast.error('Não foi possível enviar a foto. Tente de novo.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      disabled={uploading}
      aria-label={`Trocar a foto de capa de ${petDisplayName(pet, 'pet sem nome')}`}
      className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-secondary text-muted-foreground hover:ring-2 hover:ring-primary"
    >
      {uploading
        ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        : pet.photos?.[0] ? <img src={pet.photos[0]} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Camera className="h-4 w-4" aria-hidden="true" />}
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
    </button>
  );
}

export default function ClubPetsDataGrid({ clubId, canManage = true }) {
  const { user } = useAuth();
  const { data: pets = [], isLoading, isError, refetch } = useMyPets(clubId);
  const updatePet = useUpdatePet();
  const createPet = useCreatePet();
  const deletePetMutation = useDeletePet();
  const [savingId, setSavingId] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const [importing, setImporting] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [sheet, setSheet] = useState(false);

  async function handleFieldChange(petId, field, value) {
    setSavingId(petId);
    try {
      await updatePet.mutateAsync({ petId, updates: { [field]: value } });
    } catch {
      toast.error('Não foi possível salvar. Tente de novo.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(pet) {
    const name = petDisplayName(pet, 'este pet');
    if (!(await confirmDialog({ title: `Excluir ${name}?`, description: 'O cadastro sai do ar e não dá para desfazer.', confirmLabel: 'Excluir' }))) return;
    try {
      await deletePetMutation.mutateAsync(pet.id);
      toast.success('Pet excluído.');
    } catch {
      toast.error('Não foi possível excluir. Tente de novo.');
    }
  }

  async function handleDownloadTemplate() {
    try {
      const XLSX = await import('xlsx');
      const workbook = buildPetImportWorkbook(XLSX, pets);
      XLSX.writeFile(workbook, `viralata-animais-${clubId}.xlsx`);
    } catch {
      toast.error('Não foi possível gerar a planilha.');
    }
  }

  async function handleFileSelected(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setParsing(true);
    try {
      const XLSX = file.name.toLowerCase().endsWith('.xlsx') ? await import('xlsx') : null;
      const rawRows = await readImportFile(file, XLSX);
      const result = validateAndMapRows(rawRows, pets);
      setPreview(result);
    } catch (err) {
      toast.error(err.message || 'Não foi possível ler o arquivo.');
    } finally {
      setParsing(false);
    }
  }

  function setDuplicateAction(row, action) {
    setPreview((prev) => ({
      ...prev,
      duplicates: prev.duplicates.map((d) => (d.row === row ? { ...d, action } : d)),
    }));
  }

  async function handleConfirmImport() {
    if (!preview) return;
    setImporting(true);
    let inserted = 0;
    let replaced = 0;
    try {
      // Remove cada item da lista local (e do preview em tela) assim que a
      // escrita é confirmada — se uma linha mais adiante falhar, o retry só
      // reprocessa o que ainda não foi salvo, sem duplicar animais já
      // inseridos (que não têm ID para serem reconhecidos como duplicata).
      const remaining = [...preview.toInsert];
      while (remaining.length > 0) {
        const item = remaining[0];
        await createPet.mutateAsync({ ...item.petData, photos: [], owner_id: clubId, owner_type: 'organization' });
        inserted += 1;
        remaining.shift();
        setPreview((prev) => (prev ? { ...prev, toInsert: [...remaining] } : prev));
      }
      const toReplace = preview.duplicates.filter((d) => d.action === 'replace');
      for (const dup of toReplace) {
        await updatePet.mutateAsync({ petId: dup.id, updates: dup.petData });
        replaced += 1;
        setPreview((prev) => (prev
          ? { ...prev, duplicates: prev.duplicates.map((d) => (d.row === dup.row ? { ...d, action: 'keep' } : d)) }
          : prev));
      }
      toast.success(`Importação concluída: ${plural(inserted, 'novo')}, ${plural(replaced, 'atualizado')}.`);
      setPreview(null);
      setImportOpen(false);
    } catch (err) {
      toast.error(err.message || 'Não foi possível concluir a importação.');
    } finally {
      setImporting(false);
    }
  }

  function closeImport() {
    setImportOpen(false);
    setPreview(null);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {pets.length > 0 && canManage && (
          <div className="hidden rounded-xl border border-border bg-card p-1 md:flex" role="group" aria-label="Como ver os pets">
            {[[false, 'Lista'], [true, 'Planilha']].map(([value, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={sheet === value}
                onClick={() => setSheet(value)}
                className={cn('min-h-9 rounded-lg px-3 text-sm font-semibold transition-colors', sheet === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {canManage && (
          <div className="flex w-full gap-2 md:ml-auto md:w-auto [&>*]:flex-1">
            <Button variant="outline" onClick={() => setImportOpen(true)}><Upload className="mr-1.5 h-4 w-4" aria-hidden="true" /> Importar</Button>
            <Button asChild><Link to={`/pets/new?abrigo=${clubId}`}><PlusCircle className="mr-1.5 h-4 w-4" aria-hidden="true" /> Novo pet</Link></Button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}</div>
      ) : isError ? (
        <ErrorState title="Não foi possível carregar os pets" onRetry={refetch} />
      ) : pets.length === 0 ? (
        <EmptyState
          title="Nenhum pet cadastrado"
          description={canManage ? 'Cadastre o primeiro ou importe uma planilha com vários de uma vez.' : 'Este abrigo ainda não cadastrou pets.'}
        />
      ) : !sheet || !canManage ? (
        <PetsOpsTable pets={pets} canManage={canManage} />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">Mude direto na tabela: cada campo salva sozinho ao sair dele.</p>
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/60">
                  <TableHead className="w-14 px-3 py-3">Foto</TableHead>
                  {[...TEXT_COLUMNS, ...SELECT_COLUMNS].map((c) => <TableHead key={c.field} className="px-3 py-3">{c.label}</TableHead>)}
                  <TableHead className="w-10 px-3 py-3"><span className="sr-only">Excluir</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pets.map((pet) => {
                  const name = petDisplayName(pet, 'pet sem nome');
                  const saving = savingId === pet.id;
                  return (
                    <TableRow key={pet.id} className={saving ? 'opacity-60' : ''}>
                      <TableCell className="px-3 py-2"><PhotoCell pet={pet} uid={user?.uid} /></TableCell>
                      {TEXT_COLUMNS.map(({ field, label, width }) => (
                        <TableCell key={field} className="px-1 py-2">
                          <Input
                            defaultValue={pet[field] || ''}
                            aria-label={`${label} de ${name}`}
                            disabled={saving}
                            onBlur={(e) => { if (e.target.value !== (pet[field] || '')) handleFieldChange(pet.id, field, e.target.value); }}
                            className={cn('h-10 border-transparent bg-transparent text-sm hover:border-input focus-visible:border-input focus-visible:bg-background', width)}
                          />
                        </TableCell>
                      ))}
                      {SELECT_COLUMNS.map(({ field, label, options, width }) => (
                        <TableCell key={field} className="px-1 py-2">
                          <Select value={pet[field]} onValueChange={(v) => handleFieldChange(pet.id, field, v)} disabled={saving}>
                            <SelectTrigger aria-label={`${label} de ${name}`} className={cn('h-10 border-transparent bg-transparent hover:border-input', width)}><SelectValue placeholder="Escolher" /></SelectTrigger>
                            <SelectContent>{Object.entries(options).map(([value, text]) => <SelectItem key={value} value={value}>{text}</SelectItem>)}</SelectContent>
                          </Select>
                        </TableCell>
                      ))}
                      <TableCell className="px-3 py-2 text-center">
                        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" aria-label={`Excluir ${name}`} onClick={() => handleDelete(pet)}>
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <Dialog open={importOpen} onOpenChange={(v) => !v && closeImport()}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Importar pets de uma planilha</DialogTitle>
            <DialogDescription>
              Baixe o modelo, preencha uma linha por pet e envie o arquivo. Nada é salvo antes de você confirmar.
            </DialogDescription>
          </DialogHeader>

          {!preview && (
            <Button variant="outline" className="w-full" onClick={handleDownloadTemplate}>
              <Download className="mr-1.5 h-4 w-4" aria-hidden="true" /> {pets.length > 0 ? 'Baixar modelo com os pets atuais' : 'Baixar modelo'}
            </Button>
          )}
          {!preview && (
            <label className="flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-border p-8 text-center transition-colors hover:bg-secondary/40">
              <UploadCloud className="h-8 w-8 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                {parsing ? 'Lendo o arquivo...' : 'Escolher arquivo (.xlsx, .csv ou .json)'}
              </span>
              <input type="file" accept=".xlsx,.csv,.json" className="sr-only" disabled={parsing} onChange={handleFileSelected} />
            </label>
          )}

          {preview && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="success" className="rounded-full">{plural(preview.toInsert.length, 'novo')}</Badge>
                <Badge variant="secondary" className="rounded-full">{plural(preview.duplicates.length, 'já cadastrado', 'já cadastrados')}</Badge>
                <Badge variant="destructive" className="rounded-full">{preview.errors.length} com erro</Badge>
              </div>

              {preview.duplicates.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-bold">Já cadastrados: o que fazer?</h4>
                  <div className="space-y-2">
                    {preview.duplicates.map((dup) => (
                      <div key={dup.row} className="flex flex-wrap items-center gap-2 rounded-xl border border-border p-2.5 text-xs">
                        <span className="flex-1">Linha {dup.row}: <strong>{dup.name}</strong></span>
                        <Button
                          type="button"
                          size="sm"
                          variant={dup.action === 'keep' ? 'default' : 'outline'}
                          onClick={() => setDuplicateAction(dup.row, 'keep')}
                        >
                          Manter atual
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={dup.action === 'replace' ? 'default' : 'outline'}
                          onClick={() => setDuplicateAction(dup.row, 'replace')}
                        >
                          Substituir
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {preview.errors.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-bold">Erros encontrados</h4>
                  <div className="space-y-1.5">
                    {preview.errors.map((err, i) => (
                      <div key={i} className="rounded-lg bg-destructive/10 px-3 py-1.5 text-xs text-destructive">
                        Linha {err.row} ({err.field}): {err.message}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Button
                className="w-full"
                onClick={handleConfirmImport}
                disabled={importing || (preview.toInsert.length === 0 && preview.duplicates.every((d) => d.action !== 'replace'))}
              >
                {importing ? 'Importando...' : 'Confirmar importação'}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
