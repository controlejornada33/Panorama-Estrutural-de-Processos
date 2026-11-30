-- Status operacionais também passam a ter ícone próprio.
ALTER TABLE "operational_status" ADD COLUMN "icon" TEXT NOT NULL DEFAULT 'circle-dot';

UPDATE "operational_status"
SET "icon" = CASE "id"
    WHEN 'critico' THEN 'circle-x'
    WHEN 'alerta' THEN 'triangle-alert'
    WHEN 'estruturando' THEN 'info'
    WHEN 'funcionando' THEN 'circle-check'
    ELSE "icon"
END
WHERE "id" IN ('critico', 'alerta', 'estruturando', 'funcionando');

-- Padroniza os nomes de ícones das dimensões para os nomes usados pelo seletor.
UPDATE "support_dimension"
SET "icon" = CASE "id"
    WHEN 'pe' THEN 'users'
    WHEN 'pr' THEN 'refresh-cw'
    WHEN 't' THEN 'cpu'
    ELSE "icon"
END
WHERE "id" IN ('pe', 'pr', 't');
