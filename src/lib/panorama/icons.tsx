import { createElement, forwardRef, type ComponentProps } from "react";
import { DynamicIcon, iconNames, type IconName } from "lucide-react/dynamic";
import {
  Activity,
  BadgeDollarSign,
  Banknote,
  Bell,
  BookOpen,
  Boxes,
  Building2,
  Calendar,
  CarFront,
  ChartLine,
  ChartPie,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Cloud,
  Contact,
  Cpu,
  CreditCard,
  Database,
  DollarSign,
  Factory,
  FileText,
  FileWarning,
  Flag,
  Folder,
  Fuel,
  Gauge,
  Handshake,
  Info,
  Layers,
  Lock,
  MapPin,
  Monitor,
  MonitorSmartphone,
  Network,
  Package,
  PackageCheck,
  PiggyBank,
  Plane,
  Receipt,
  RefreshCw,
  Repeat,
  Route,
  Server,
  Settings,
  Ship,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Store,
  Table,
  Target,
  TriangleAlert,
  Truck,
  User,
  UserCheck,
  UserCog,
  Users,
  Wallet,
  Warehouse,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export type IconCategoryID =
  | "todos"
  | "lucide"
  | "transporte"
  | "documentos"
  | "pessoas"
  | "financas"
  | "sistemas"
  | "operacao";

export const ICON_CATEGORIES: { id: IconCategoryID; label: string }[] = [
  { id: "todos", label: "Sugeridos" },
  { id: "transporte", label: "Transporte" },
  { id: "documentos", label: "Documentos" },
  { id: "pessoas", label: "Pessoas" },
  { id: "financas", label: "Finanças" },
  { id: "sistemas", label: "Sistemas" },
  { id: "operacao", label: "Operação" },
];

export type PanoramaIcon = {
  name: string;
  label: string;
  category: Exclude<IconCategoryID, "todos" | "lucide">;
  Icon: LucideIcon;
};

export const PANORAMA_ICONS: PanoramaIcon[] = [
  // Transporte
  { name: "truck", label: "Caminhão", category: "transporte", Icon: Truck },
  { name: "car-front", label: "Veículo", category: "transporte", Icon: CarFront },
  { name: "fuel", label: "Combustível", category: "transporte", Icon: Fuel },
  { name: "gauge", label: "Desempenho", category: "transporte", Icon: Gauge },
  { name: "route", label: "Rota", category: "transporte", Icon: Route },
  { name: "map-pin", label: "Localização", category: "transporte", Icon: MapPin },
  { name: "plane", label: "Aéreo", category: "transporte", Icon: Plane },
  { name: "ship", label: "Marítimo", category: "transporte", Icon: Ship },
  { name: "package", label: "Carga", category: "transporte", Icon: Package },
  {
    name: "package-check",
    label: "Carga conferida",
    category: "transporte",
    Icon: PackageCheck,
  },
  { name: "boxes", label: "Volumes", category: "transporte", Icon: Boxes },
  { name: "warehouse", label: "Armazém", category: "transporte", Icon: Warehouse },

  // Documentos
  { name: "file-text", label: "Documento", category: "documentos", Icon: FileText },
  {
    name: "file-warning",
    label: "Documento em risco",
    category: "documentos",
    Icon: FileWarning,
  },
  {
    name: "clipboard-check",
    label: "Checklist",
    category: "documentos",
    Icon: ClipboardCheck,
  },
  {
    name: "clipboard-list",
    label: "Lista",
    category: "documentos",
    Icon: ClipboardList,
  },
  { name: "table", label: "Tabela", category: "documentos", Icon: Table },
  { name: "receipt", label: "Recibo", category: "documentos", Icon: Receipt },
  { name: "book-open", label: "Manual", category: "documentos", Icon: BookOpen },
  { name: "folder", label: "Pasta", category: "documentos", Icon: Folder },

  // Pessoas
  { name: "users", label: "Equipe", category: "pessoas", Icon: Users },
  { name: "user", label: "Pessoa", category: "pessoas", Icon: User },
  { name: "user-check", label: "Pessoa validada", category: "pessoas", Icon: UserCheck },
  { name: "user-cog", label: "Gestão de pessoas", category: "pessoas", Icon: UserCog },
  { name: "contact", label: "Contato", category: "pessoas", Icon: Contact },
  { name: "handshake", label: "Acordo", category: "pessoas", Icon: Handshake },

  // Finanças
  { name: "wallet", label: "Carteira", category: "financas", Icon: Wallet },
  {
    name: "badge-dollar-sign",
    label: "Receita",
    category: "financas",
    Icon: BadgeDollarSign,
  },
  { name: "dollar-sign", label: "Valor", category: "financas", Icon: DollarSign },
  { name: "credit-card", label: "Pagamento", category: "financas", Icon: CreditCard },
  { name: "banknote", label: "Dinheiro", category: "financas", Icon: Banknote },
  { name: "piggy-bank", label: "Economia", category: "financas", Icon: PiggyBank },
  { name: "chart-line", label: "Indicador", category: "financas", Icon: ChartLine },
  { name: "chart-pie", label: "Participação", category: "financas", Icon: ChartPie },

  // Sistemas
  { name: "monitor", label: "Sistema", category: "sistemas", Icon: Monitor },
  {
    name: "monitor-smartphone",
    label: "Multiplataforma",
    category: "sistemas",
    Icon: MonitorSmartphone,
  },
  { name: "server", label: "Servidor", category: "sistemas", Icon: Server },
  { name: "database", label: "Base de dados", category: "sistemas", Icon: Database },
  { name: "cpu", label: "Processamento", category: "sistemas", Icon: Cpu },
  { name: "network", label: "Integração", category: "sistemas", Icon: Network },
  { name: "cloud", label: "Nuvem", category: "sistemas", Icon: Cloud },
  { name: "smartphone", label: "Aplicativo", category: "sistemas", Icon: Smartphone },
  { name: "settings", label: "Configuração", category: "sistemas", Icon: Settings },
  {
    name: "shield-check",
    label: "Segurança",
    category: "sistemas",
    Icon: ShieldCheck,
  },
  { name: "lock", label: "Acesso", category: "sistemas", Icon: Lock },

  // Operação
  { name: "clock", label: "Prazo", category: "operacao", Icon: Clock },
  { name: "calendar", label: "Agenda", category: "operacao", Icon: Calendar },
  {
    name: "triangle-alert",
    label: "Alerta",
    category: "operacao",
    Icon: TriangleAlert,
  },
  { name: "info", label: "Informação", category: "operacao", Icon: Info },
  {
    name: "circle-check",
    label: "Concluído",
    category: "operacao",
    Icon: CircleCheck,
  },
  { name: "circle-x", label: "Crítico", category: "operacao", Icon: CircleX },
  {
    name: "refresh-cw",
    label: "Atualização",
    category: "operacao",
    Icon: RefreshCw,
  },
  { name: "repeat", label: "Recorrência", category: "operacao", Icon: Repeat },
  { name: "wrench", label: "Manutenção", category: "operacao", Icon: Wrench },
  { name: "factory", label: "Operação", category: "operacao", Icon: Factory },
  { name: "building-2", label: "Empresa", category: "operacao", Icon: Building2 },
  { name: "store", label: "Comercial", category: "operacao", Icon: Store },
  {
    name: "shopping-cart",
    label: "Compra",
    category: "operacao",
    Icon: ShoppingCart,
  },
  { name: "bell", label: "Notificação", category: "operacao", Icon: Bell },
  { name: "flag", label: "Marco", category: "operacao", Icon: Flag },
  { name: "target", label: "Meta", category: "operacao", Icon: Target },
  { name: "layers", label: "Estrutura", category: "operacao", Icon: Layers },
  { name: "activity", label: "Atividade", category: "operacao", Icon: Activity },
];

const ICON_BY_NAME = new Map(PANORAMA_ICONS.map((item) => [item.name, item]));

/** Todos os nomes válidos do Lucide, incluindo aliases antigos já salvos. */
const LUCIDE_NAMES = new Set<string>(iconNames);

export function isLucideIconName(name: string) {
  return LUCIDE_NAMES.has(name);
}

// Um componente por nome, criado uma vez: identidade estável entre renders
// (senão o React remontaria o ícone a cada renderização).
const dynamicIcons = new Map<string, LucideIcon>();

function getDynamicIcon(name: string): LucideIcon {
  let Icon = dynamicIcons.get(name);
  if (!Icon) {
    Icon = forwardRef<SVGSVGElement, ComponentProps<LucideIcon>>(
      function LucideDynamicIcon({ className, style, ...props }, ref) {
        return (
          <DynamicIcon
            {...props}
            ref={ref}
            name={name as IconName}
            className={className}
            style={style}
            // Enquanto o arquivo do ícone carrega, reserva o espaço (sem pular).
            fallback={() => (
              <span
                aria-hidden="true"
                className={className}
                style={{ display: "inline-block", ...style }}
              />
            )}
          />
        );
      },
    ) as LucideIcon;
    Icon.displayName = `LucideIcon(${name})`;
    dynamicIcons.set(name, Icon);
  }
  return Icon;
}

/**
 * Ícones sugeridos carregam junto com a página; qualquer outro ícone do
 * Lucide é carregado sob demanda, só quando aparece na tela.
 */
export function getIcon(name: string | undefined | null): LucideIcon {
  if (!name) return Layers;
  const curated = ICON_BY_NAME.get(name);
  if (curated) return curated.Icon;
  if (LUCIDE_NAMES.has(name)) return getDynamicIcon(name);
  return Layers;
}

/**
 * Renderiza um ícone pelo nome. Use no lugar de `const Icon = getIcon(n)` quando
 * o nome muda a cada item (ex.: listas), sem recriar componentes no render.
 */
export function IconByName({
  name,
  ...props
}: { name: string | undefined | null } & ComponentProps<LucideIcon>) {
  return createElement(getIcon(name), props);
}

export function getIconLabel(name: string | undefined | null) {
  if (!name) return "layers";
  return ICON_BY_NAME.get(name)?.label ?? name;
}
