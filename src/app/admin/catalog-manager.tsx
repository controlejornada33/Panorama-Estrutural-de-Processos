"use client";

import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRealtime } from "@/hooks/use-realtime";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { IconPicker } from "@/components/panorama/icon-picker";
import { DEFAULT_CATALOG } from "@/lib/panorama/catalog";
import { isValidHex } from "@/lib/panorama/colors";
import { getIcon } from "@/lib/panorama/icons";
import type {
  OperationalStatus,
  PanoramaMeta,
  SupportDimension,
} from "@/lib/panorama/types";
import { ApiError, apiFetch } from "@/lib/api";

type Kind = "status" | "dimension";
type Entry = OperationalStatus | SupportDimension;

const META_KEY = ["panorama-meta"] as const;

async function fetchMeta(): Promise<PanoramaMeta> {
  const response = await apiFetch("/api/panorama/meta", { cache: "no-store" });
  if (!response.ok) throw new ApiError("Não foi possível carregar o catálogo.", response.status);
  return (await response.json()) as PanoramaMeta;
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function reindex(entries: Entry[]): Entry[] {
  return entries.map((entry, index) => ({ ...entry, order: index }));
}

function EntryDialog({
  kind,
  value,
  usedIds,
  onSave,
  onClose,
}: {
  kind: Kind;
  value: Entry | "new";
  usedIds: string[];
  onSave: (entry: Entry, previousId: string | null) => void;
  onClose: () => void;
}) {
  const isStatus = kind === "status";
  const initial: Entry = isStatus
    ? value !== "new" && "hex" in value
      ? value
      : {
          id: "",
          label: "",
          shortLabel: "",
          description: "",
          hex: "#dc2626",
          icon: "circle-dot",
          order: 0,
        }
    : value !== "new" && "icon" in value
      ? value
      : {
          id: "",
          label: "",
          shortLabel: "",
          description: "",
          icon: "users",
          order: 0,
        };

  const [id, setId] = useState(initial.id);
  const [label, setLabel] = useState(initial.label);
  const [shortLabel, setShortLabel] = useState(initial.shortLabel);
  const [description, setDescription] = useState(initial.description);
  const [hex, setHex] = useState(
    "hex" in initial ? initial.hex : "#dc2626",
  );
  const [icon, setIcon] = useState(
    "icon" in initial ? initial.icon : isStatus ? "circle-dot" : "users",
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit() {
    const nextErrors: Record<string, string> = {};
    const finalId = id.trim() || slugify(label);
    if (!finalId) nextErrors.id = "Informe um ID ou um nome.";
    if (usedIds.includes(finalId))
      nextErrors.id = "Este ID já está em uso.";
    if (!label.trim()) nextErrors.label = "Informe o nome.";
    if (!shortLabel.trim()) nextErrors.shortLabel = "Informe a sigla.";
    if (isStatus && !isValidHex(hex))
      nextErrors.hex = "Use uma cor hexadecimal válida (#RRGGBB).";
    if (!icon.trim()) nextErrors.icon = "Escolha um ícone.";
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    onSave(
      isStatus
        ? {
            id: finalId,
            label: label.trim(),
            shortLabel: shortLabel.trim(),
            description: description.trim(),
            hex: hex.startsWith("#") ? hex : `#${hex}`,
            icon: icon.trim(),
            order: initial.order,
          }
        : {
            id: finalId,
            label: label.trim(),
            shortLabel: shortLabel.trim(),
            description: description.trim(),
            icon: icon.trim(),
            order: initial.order,
          },
      value === "new" ? null : value.id,
    );
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>
          {value === "new" ? "Novo registro" : "Editar registro"}
        </DialogTitle>
        <DialogDescription>
          {isStatus
            ? "Cadastre o status operacional, sua cor e seu ícone."
            : "Cadastre uma dimensão de suporte e seu ícone."}
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="catalog-id">ID</Label>
          <Input
            id="catalog-id"
            value={id}
            onChange={(event) => setId(event.target.value)}
            placeholder={slugify(label) || "critico"}
            aria-invalid={Boolean(errors.id)}
          />
          {errors.id ? (
            <p className="text-xs text-destructive">{errors.id}</p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="catalog-label">Nome</Label>
          <Input
            id="catalog-label"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder={isStatus ? "Em alerta" : "Pessoas"}
            aria-invalid={Boolean(errors.label)}
          />
          {errors.label ? (
            <p className="text-xs text-destructive">{errors.label}</p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="catalog-short">Sigla / rótulo curto</Label>
          <Input
            id="catalog-short"
            value={shortLabel}
            onChange={(event) => setShortLabel(event.target.value)}
            placeholder={isStatus ? "Em alerta" : "Pe"}
            aria-invalid={Boolean(errors.shortLabel)}
          />
          {errors.shortLabel ? (
            <p className="text-xs text-destructive">{errors.shortLabel}</p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="catalog-description">Descrição</Label>
          <Input
            id="catalog-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Descrição exibida na legenda"
          />
        </div>

        {isStatus ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="catalog-hex">Cor</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Selecionar cor"
                value={isValidHex(hex) ? hex : "#dc2626"}
                onChange={(event) => setHex(event.target.value)}
                className="size-9 cursor-pointer rounded-md border border-input bg-transparent p-1"
              />
              <Input
                id="catalog-hex"
                value={hex}
                onChange={(event) => setHex(event.target.value)}
                placeholder="#dc2626"
                aria-invalid={Boolean(errors.hex)}
              />
            </div>
            {errors.hex ? (
              <p className="text-xs text-destructive">{errors.hex}</p>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Label>Ícone</Label>
          <IconPicker
            value={icon}
            onChange={setIcon}
            invalid={Boolean(errors.icon)}
          />
          {errors.icon ? (
            <p className="text-xs text-destructive">{errors.icon}</p>
          ) : null}
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button onClick={submit}>
          {value === "new" ? "Adicionar" : "Salvar"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

export function CatalogManager({ kind }: { kind: Kind }) {
  const queryClient = useQueryClient();
  const isStatus = kind === "status";
  const { data, isLoading } = useQuery({
    queryKey: META_KEY,
    queryFn: fetchMeta,
  });

  useRealtime((event) => {
    if (event.topic === "panorama-meta") {
      void queryClient.invalidateQueries({ queryKey: META_KEY });
    }
  });

  const [editing, setEditing] = useState<Entry | "new" | null>(null);
  const [deleting, setDeleting] = useState<Entry | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const commitId = useRef(0);

  const entries: Entry[] =
    (isStatus ? data?.statuses : data?.dimensions) ??
    (isStatus ? DEFAULT_CATALOG.statuses : DEFAULT_CATALOG.dimensions);

  async function commit(
    nextEntries: Entry[],
    rename?: { from: string; to: string },
  ) {
    const previous: PanoramaMeta = data ?? {
      statuses: DEFAULT_CATALOG.statuses,
      dimensions: DEFAULT_CATALOG.dimensions,
    };
    const catalog: PanoramaMeta = {
      statuses: isStatus
        ? (nextEntries as OperationalStatus[])
        : previous.statuses,
      dimensions: isStatus
        ? previous.dimensions
        : (nextEntries as SupportDimension[]),
    };
    const id = ++commitId.current;

    setSaving(true);
    setError(null);
    setMessage(null);
    queryClient.setQueryData<PanoramaMeta>(META_KEY, catalog);

    try {
      const response = await apiFetch("/api/panorama/meta", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...catalog,
          renames: rename
            ? { [isStatus ? "statuses" : "dimensions"]: { [rename.from]: rename.to } }
            : undefined,
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(body.error ?? "Não foi possível salvar.");
      }
      if (id === commitId.current) {
        queryClient.setQueryData<PanoramaMeta>(META_KEY, catalog);
        setMessage("Salvo automaticamente.");
      }
    } catch (cause) {
      if (id === commitId.current) {
        queryClient.setQueryData<PanoramaMeta>(META_KEY, previous);
        setError(
          cause instanceof Error ? cause.message : "Não foi possível salvar.",
        );
      }
    } finally {
      if (id === commitId.current) setSaving(false);
    }
  }

  function upsert(entry: Entry, previousId: string | null) {
    const next = [...entries];
    // Localiza pelo ID original: editar o ID substitui o registro, não duplica.
    const index = next.findIndex((item) => item.id === (previousId ?? entry.id));
    if (index >= 0) next[index] = entry;
    else next.push({ ...entry, order: next.length });
    setEditing(null);
    void commit(
      reindex(next),
      previousId && previousId !== entry.id
        ? { from: previousId, to: entry.id }
        : undefined,
    );
  }

  function remove(entry: Entry) {
    setDeleting(null);
    void commit(reindex(entries.filter((item) => item.id !== entry.id)));
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= entries.length) return;
    const next = [...entries];
    [next[index], next[target]] = [next[target], next[index]];
    void commit(reindex(next));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {isStatus
            ? "Status usados na legenda, filtros e troca rápida do Panorama. Alterações salvas automaticamente; novos itens entram no fim e as setas reordenam."
            : "Dimensões exibidas como ícones de suporte nos processos. Alterações salvas automaticamente; novos itens entram no fim e as setas reordenam."}
        </p>
        <div className="flex items-center gap-2">
          <Button onClick={() => setEditing("new")} className="gap-1.5">
            <Plus className="size-4" />
            Novo
          </Button>
          {saving ? (
            <span className="text-xs text-muted-foreground">Salvando...</span>
          ) : null}
        </div>
      </div>

      {message ? (
        <p role="status" className="text-sm font-medium text-success">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}

      <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
        <Table>
          <TableHeader className="surface-navy bg-navy text-navy-foreground [&_tr]:border-0">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-28">Ordem</TableHead>
              <TableHead>ID</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead>{isStatus ? "Cor / ícone" : "Ícone"}</TableHead>
              <TableHead>Descrição</TableHead>
              <TableHead className="w-24 text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="p-6 text-center text-sm">
                  Carregando catálogo...
                </TableCell>
              </TableRow>
            ) : entries.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="p-6 text-center text-sm">
                  Nenhum registro cadastrado.
                </TableCell>
              </TableRow>
            ) : (
              entries.map((entry, index) => {
                const Icon = "icon" in entry ? getIcon(entry.icon) : null;
                return (
                  <TableRow key={entry.id}>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <span className="w-5 text-sm font-medium tabular-nums">
                          {index + 1}
                        </span>
                        <div className="flex flex-col">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Mover ${entry.label} para cima`}
                            disabled={index === 0}
                            onClick={() => move(index, -1)}
                            className="size-5"
                          >
                            <ArrowUp className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Mover ${entry.label} para baixo`}
                            disabled={index === entries.length - 1}
                            onClick={() => move(index, 1)}
                            className="size-5"
                          >
                            <ArrowDown className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-bold">
                      {entry.id}
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-medium">{entry.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {entry.shortLabel}
                      </p>
                    </TableCell>
                    <TableCell>
                      {Icon ? (
                        <span className="inline-flex items-center gap-2 text-xs">
                          <Icon
                            className="size-4"
                            style={
                              isStatus && "hex" in entry
                                ? { color: entry.hex }
                                : undefined
                            }
                          />
                          {"icon" in entry ? entry.icon : ""}
                          {isStatus && "hex" in entry ? (
                            <span
                              className="size-3 rounded-full ring-1 ring-foreground/10"
                              style={{ backgroundColor: entry.hex }}
                            />
                          ) : null}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {entry.description || "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Editar ${entry.label}`}
                          onClick={() => setEditing(entry)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Excluir ${entry.label}`}
                          onClick={() => setDeleting(entry)}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {editing ? (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
        >
          <EntryDialog
            key={editing === "new" ? "new" : editing.id}
            kind={kind}
            value={editing}
            usedIds={entries
              .filter((entry) => entry.id !== (editing === "new" ? "" : editing.id))
              .map((entry) => entry.id)}
            onSave={upsert}
            onClose={() => setEditing(null)}
          />
        </Dialog>
      ) : null}

      {deleting ? (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir registro?</AlertDialogTitle>
              <AlertDialogDescription>
                &ldquo;{deleting.label}&rdquo; será removido do catálogo após
                salvar as alterações.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex flex-wrap justify-end gap-2">
              <AlertDialogClose render={<Button variant="outline" />}>
                Cancelar
              </AlertDialogClose>
              <AlertDialogClose
                render={
                  <Button
                    variant="destructive"
                    onClick={() => remove(deleting)}
                  />
                }
              >
                Excluir
              </AlertDialogClose>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </div>
  );
}
