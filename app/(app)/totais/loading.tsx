import { MESES_FULL } from "@/lib/data";

// Esqueleto exibido enquanto o servidor monta o mês (navegação inicial/recarga).
export default function LoadingTotais() {
  const hoje = new Date();
  return (
    <div className="totais-page">
      <header className="totais-topbar">
        <h1 className="totais-title">totais</h1>
        <div className="totais-month-switcher">
          <span className="totais-month-btn" aria-hidden="true">‹</span>
          <span className="totais-month-label">{MESES_FULL[hoje.getMonth()]}/{hoje.getFullYear()}</span>
          <span className="totais-month-btn" aria-hidden="true">›</span>
        </div>
        <div className="totais-topbar-spacer" aria-hidden="true" />
      </header>

      <main className="totais-container totais-carregando" aria-busy="true">
        <section className="totais-section">
          <h2 className="totais-section-title">cálculos do mês</h2>
          <div className="totais-cards">
            {[0, 1, 2, 3].map((i) => (
              <article className="totais-card" key={i}>
                <div>
                  <h3 className="totais-card-heading">&nbsp;</h3>
                </div>
                <div>
                  <div className="totais-card-value">&nbsp;</div>
                  <div className="totais-card-sub">&nbsp;</div>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className="totais-section">
          <h2 className="totais-section-title">movimentações do mês</h2>
          <div className="totais-list-box">
            {[0, 1, 2, 3, 4].map((i) => (
              <div className="totais-list-row" key={i}>
                <div className="totais-list-row-left">
                  <span className="totais-list-label">&nbsp;</span>
                </div>
                <span className="totais-list-amount">&nbsp;</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
