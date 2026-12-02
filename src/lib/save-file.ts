import { IS_ANDROID_APP } from "@/lib/api";

type FileSource = {
  toBlob: () => Promise<Blob>;
  toFile: (fileName: string) => Promise<void>;
};

/**
 * Entrega um .xlsx ao usuário.
 * - Web e desktop: download normal.
 * - App Android: o WebView não baixa `blob:`; o seletor do sistema pergunta onde
 *   salvar e o arquivo é gravado lá. Cancelar o seletor não é erro.
 */
export async function saveXlsx(file: FileSource, fileName: string) {
  if (!IS_ANDROID_APP) return file.toFile(fileName);

  const [{ save }, { writeFile }] = await Promise.all([
    import("@tauri-apps/plugin-dialog"),
    import("@tauri-apps/plugin-fs"),
  ]);
  const target = await save({
    defaultPath: fileName,
    filters: [
      {
        name: "Excel",
        extensions: ["xlsx"],
      },
    ],
  });
  if (!target) return;
  const blob = await file.toBlob();
  await writeFile(target, new Uint8Array(await blob.arrayBuffer()));
}
