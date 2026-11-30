-- Catálogo global de status operacionais.
CREATE TABLE "operational_status" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "label" TEXT NOT NULL,
    "shortLabel" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "hex" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0
);

INSERT INTO "operational_status" ("id", "label", "shortLabel", "description", "hex", "order") VALUES
    ('critico', 'Crítico', 'Crítico', 'Interrupção ou alto impacto no processo', '#dc2626', 0),
    ('alerta', 'Em alerta', 'Em alerta', 'Risco ou desvio que requer atenção', '#f59e0b', 1),
    ('estruturando', 'Estruturando', 'Estruturando', 'Em estruturação ou implantação', '#0284c7', 2),
    ('funcionando', 'Funcionando', 'Funcionando', 'Operando conforme o esperado', '#16a34a', 3);

-- Catálogo global de dimensões de suporte (ícones da legenda).
CREATE TABLE "support_dimension" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "label" TEXT NOT NULL,
    "shortLabel" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0
);

INSERT INTO "support_dimension" ("id", "label", "shortLabel", "description", "icon", "order") VALUES
    ('pe', 'Pessoas', 'Pe', 'Envolvimento de pessoas, capacitação e rotina', 'Users', 0),
    ('pr', 'Processo', 'Pr', 'Fluxo, regras e padronização do processo', 'RefreshCw', 1),
    ('t', 'Tecnologia', 'T', 'Sistemas e automações envolvidos (ERP / GoBrax)', 'Cpu', 2);
