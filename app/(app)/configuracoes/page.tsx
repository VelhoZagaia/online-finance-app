import { readDb } from "@/lib/db";
import { parseISO, toISO } from "@/lib/calc";
import SettingsPane from "@/components/SettingsPane";

export const dynamic = "force-dynamic";

export default async function ConfiguracoesPage() {
  const db = await readDb();
  return (
    <div>
      <h1 className="page-title">configurações</h1>
      <SettingsPane
        fontSize={db.settings.fontSize}
        fontSizeMobile={db.settings.fontSizeMobile}
        limiteAmarelo={db.settings.limiteAmarelo}
        saldoInicial={db.settings.saldoInicial}
        dataReferencia={toISO(parseISO(db.settings.dataReferencia))}
      />
    </div>
  );
}
