"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDirection } from "@/components/ui/direction";
import { Input } from "@/components/ui/input";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { XIcon, SearchIcon } from "lucide-react";

const SHORTCUT_KEY = "/";

interface ShortcutGroup {
  title: string;
  shortcuts: {
    keys: string[];
    description: string;
  }[];
}

interface DataGridKeyboardShortcutsProps {
  enableSearch?: boolean;
  enableUndoRedo?: boolean;
  enablePaste?: boolean;
  enableRowCreation?: boolean;
  enableRowDeletion?: boolean;
}

export const DataGridKeyboardShortcuts = React.memo(
  DataGridKeyboardShortcutsImpl,
);

function DataGridKeyboardShortcutsImpl({
  enableSearch = false,
  enableUndoRedo = false,
  enablePaste = false,
  enableRowCreation = false,
  enableRowDeletion = false,
}: DataGridKeyboardShortcutsProps) {
  const dir = useDirection();
  const [open, setOpen] = React.useState(false);
  const [input, setInput] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  const isMac =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);

  const modKey = isMac ? "⌘" : "Ctrl";

  const onOpenChange = React.useCallback((isOpen: boolean) => {
    setOpen(isOpen);
    if (!isOpen) {
      setInput("");
    }
  }, []);

  const onInitialFocus = React.useCallback(() => {
    inputRef.current?.focus();
    return false;
  }, []);

  const onInputChange = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setInput(event.target.value);
    },
    [],
  );

  const shortcutGroups: ShortcutGroup[] = React.useMemo(
    () => [
      {
        title: "Navegação",
        shortcuts: [
          {
            keys: ["↑", "↓", "←", "→"],
            description: "Navegar entre células",
          },
          {
            keys: ["Tab"],
            description: "Ir para a próxima célula (passa para a próxima linha)",
          },
          {
            keys: ["Shift", "Tab"],
            description: "Ir para a célula anterior (volta para a linha anterior)",
          },
          {
            keys: ["Home"],
            description: "Ir para a primeira coluna",
          },
          {
            keys: ["End"],
            description: "Ir para a última coluna",
          },
          {
            keys: [modKey, "↑"],
            description: "Ir para a primeira linha (mesma coluna)",
          },
          {
            keys: [modKey, "↓"],
            description: "Ir para a última linha (mesma coluna)",
          },
          {
            keys: [modKey, "←"],
            description: "Ir para a primeira coluna (mesma linha)",
          },
          {
            keys: [modKey, "→"],
            description: "Ir para a última coluna (mesma linha)",
          },
          {
            keys: [modKey, "Home"],
            description: "Ir para a primeira célula",
          },
          {
            keys: [modKey, "End"],
            description: "Ir para a última célula",
          },
          {
            keys: ["PgUp"],
            description: "Subir uma página",
          },
          {
            keys: ["PgDn"],
            description: "Descer uma página",
          },
          {
            keys: ["⌥", "↑"],
            description: "Rolar uma página para cima",
          },
          {
            keys: ["⌥", "↓"],
            description: "Rolar uma página para baixo",
          },
          {
            keys: ["⌥", "PgUp"],
            description: "Rolar uma página de colunas para a esquerda",
          },
          {
            keys: ["⌥", "PgDn"],
            description: "Rolar uma página de colunas para a direita",
          },
        ],
      },
      {
        title: "Colunas",
        shortcuts: [
          {
            keys: ["⌥", "→"],
            description: "Alargar coluna (com cabeçalho em foco)",
          },
          {
            keys: ["⌥", "←"],
            description: "Estreitar coluna (com cabeçalho em foco)",
          },
          {
            keys: ["Shift", "→"],
            description: "Mover coluna para a direita (com cabeçalho em foco)",
          },
          {
            keys: ["Shift", "←"],
            description: "Mover coluna para a esquerda (com cabeçalho em foco)",
          },
        ],
      },
      {
        title: "Seleção",
        shortcuts: [
          {
            keys: ["Space"],
            description: "Marcar/desmarcar linha (na coluna de seleção)",
          },
          {
            keys: ["Shift", "↑↓←→"],
            description: "Estender seleção",
          },
          {
            keys: [modKey, "Shift", "↑"],
            description: "Selecionar até o topo da tabela",
          },
          {
            keys: [modKey, "Shift", "↓"],
            description: "Selecionar até o fim da tabela",
          },
          {
            keys: [modKey, "Shift", "←"],
            description: "Selecionar até a primeira coluna",
          },
          {
            keys: [modKey, "Shift", "→"],
            description: "Selecionar até a última coluna",
          },
          {
            keys: [modKey, "A"],
            description: "Selecionar todas as células",
          },
          {
            keys: [modKey, "Click"],
            description: "Marcar/desmarcar célula",
          },
          {
            keys: ["Shift", "Click"],
            description: "Selecionar intervalo",
          },
          {
            keys: ["Esc"],
            description: "Limpar seleção",
          },
        ],
      },
      {
        title: "Edição",
        shortcuts: [
          {
            keys: ["Enter"],
            description: "Editar célula",
          },
          {
            keys: ["F2"],
            description: "Editar célula",
          },
          {
            keys: ["Double Click"],
            description: "Editar célula",
          },
          {
            keys: [modKey, "Enter"],
            description: "Abrir link (em célula de URL)",
          },
          ...(enableRowCreation
            ? [
                {
                  keys: ["Shift", "Enter"],
                  description: "Inserir linha abaixo",
                },
              ]
            : []),
          {
            keys: [modKey, "C"],
            description: "Copiar células selecionadas",
          },
          {
            keys: [modKey, "X"],
            description: "Recortar células selecionadas",
          },
          ...(enablePaste
            ? [
                {
                  keys: [modKey, "V"],
                  description: "Colar células",
                },
              ]
            : []),
          {
            keys: ["Delete"],
            description: "Limpar células selecionadas",
          },
          {
            keys: ["Backspace"],
            description: "Limpar células selecionadas",
          },
          ...(enableRowDeletion
            ? [
                {
                  keys: [modKey, "Backspace"],
                  description: "Excluir linhas selecionadas",
                },
                {
                  keys: [modKey, "Delete"],
                  description: "Excluir linhas selecionadas",
                },
              ]
            : []),
          ...(enableUndoRedo
            ? [
                {
                  keys: [modKey, "Z"],
                  description: "Desfazer última ação",
                },
                {
                  keys: [modKey, "Shift", "Z"],
                  description: "Refazer última ação",
                },
              ]
            : []),
        ],
      },
      ...(enableSearch
        ? [
            {
              title: "Busca",
              shortcuts: [
                {
                  keys: [modKey, "F"],
                  description: "Abrir busca",
                },
                {
                  keys: ["Enter"],
                  description: "Próximo resultado",
                },
                {
                  keys: ["Shift", "Enter"],
                  description: "Resultado anterior",
                },
                {
                  keys: ["Esc"],
                  description: "Fechar busca",
                },
              ],
            },
          ]
        : []),
      {
        title: "Filtros",
        shortcuts: [
          {
            keys: [modKey, "Shift", "F"],
            description: "Abrir/fechar menu de filtros",
          },
          {
            keys: ["Backspace"],
            description: "Remover filtro (com foco)",
          },
          {
            keys: ["Delete"],
            description: "Remover filtro (com foco)",
          },
        ],
      },
      {
        title: "Ordenação",
        shortcuts: [
          {
            keys: [modKey, "Shift", "S"],
            description: "Abrir/fechar menu de ordenação",
          },
          {
            keys: ["Backspace"],
            description: "Remover ordenação (com foco)",
          },
          {
            keys: ["Delete"],
            description: "Remover ordenação (com foco)",
          },
        ],
      },
      {
        title: "Geral",
        shortcuts: [
          {
            keys: [modKey, "/"],
            description: "Mostrar atalhos de teclado",
          },
        ],
      },
    ],
    [
      modKey,
      enableSearch,
      enableUndoRedo,
      enablePaste,
      enableRowCreation,
      enableRowDeletion,
    ],
  );

  const filteredGroups = React.useMemo(() => {
    if (!input.trim()) return shortcutGroups;

    const query = input.toLowerCase();
    return shortcutGroups
      .map((group) => ({
        ...group,
        shortcuts: group.shortcuts.filter(
          (shortcut) =>
            shortcut.description.toLowerCase().includes(query) ||
            shortcut.keys.some((key) => key.toLowerCase().includes(query)),
        ),
      }))
      .filter((group) => group.shortcuts.length > 0);
  }, [shortcutGroups, input]);

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key === SHORTCUT_KEY) {
        event.preventDefault();
        setOpen(true);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={dir}
        className="px-0 sm:max-w-2xl"
        initialFocus={onInitialFocus}
        showCloseButton={false}
      >
        <DialogClose
          className="absolute inset-e-6 top-6"
          render={<Button variant="ghost" size="icon" className="size-6" />}
        >
          <XIcon
          />
        </DialogClose>
        <DialogHeader className="px-6">
          <DialogTitle>Atalhos de teclado</DialogTitle>
          <DialogDescription className="sr-only">
            Use estes atalhos de teclado para navegar e interagir com a grade
            de dados com mais eficiência.
          </DialogDescription>
        </DialogHeader>
        <div className="px-6">
          <div className="relative">
            <SearchIcon className="absolute inset-s-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Buscar atalhos"
              ref={inputRef}
              placeholder="Buscar atalhos..."
              className="ps-8"
              value={input}
              onChange={onInputChange}
            />
          </div>
        </div>
        <Separator className="mx-auto data-horizontal:w-[calc(100%-(--spacing(12)))]" />
        <div className="h-[40vh] overflow-y-auto px-6">
          {filteredGroups.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                <SearchIcon className="pointer-events-none size-6" />
              </div>
              <div className="flex flex-col gap-1">
                <div className="text-lg font-medium tracking-tight">
                  Nenhum atalho encontrado
                </div>
                <p className="text-sm text-muted-foreground">
                  Tente buscar por outro termo.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {filteredGroups.map((shortcutGroup) => (
                <div key={shortcutGroup.title} className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    {shortcutGroup.title}
                  </h3>
                  <div className="divide-y divide-border rounded-md border">
                    {shortcutGroup.shortcuts.map((shortcut, index) => (
                      <ShortcutCard
                        key={index}
                        keys={shortcut.keys}
                        description={shortcut.description}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ShortcutCard({
  keys,
  description,
}: ShortcutGroup["shortcuts"][number]) {
  return (
    <div className="flex items-center gap-4 px-3 py-2">
      <span className="flex-1 text-sm">{description}</span>
      <KbdGroup className="shrink-0">
        {keys.map((key, index) => (
          <React.Fragment key={key}>
            {index > 0 && (
              <span className="text-xs text-muted-foreground">+</span>
            )}
            <Kbd>{key}</Kbd>
          </React.Fragment>
        ))}
      </KbdGroup>
    </div>
  );
}
