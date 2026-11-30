import React, { useCallback, useEffect, useState } from "react";
import { Field, Modal } from "../../components/ui";
import {
  approveAdminStore,
  getAdminStoreDetail,
  getAdminStores,
  rejectAdminStore,
} from "../../services/admin";

const STATUS_LABELS = {
  pendente: "Pendente",
  aprovada: "Aprovada",
  rejeitada: "Rejeitada",
};

function money(value) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function address(store) {
  return [
    [store.endereco_logradouro, store.endereco_numero].filter(Boolean).join(", "),
    store.endereco_bairro,
    `${store.endereco_cidade} - ${store.endereco_uf}`,
    store.endereco_cep,
  ].filter(Boolean).join(" · ");
}

export default function Stores({ notify }) {
  const [stores, setStores] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [decision, setDecision] = useState(null);
  const [reason, setReason] = useState("");
  const [decisionError, setDecisionError] = useState("");
  const [processing, setProcessing] = useState(false);

  const loadStores = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setStores(await getAdminStores(statusFilter));
    } catch (err) {
      setError(err.message || "Não foi possível carregar as lojas.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadStores();
  }, [loadStores]);

  async function openStore(store) {
    setSelected(null);
    setDetailLoading(true);
    setDetailError("");
    try {
      setSelected(await getAdminStoreDetail(store.id));
    } catch (err) {
      setDetailError(err.message || "Não foi possível consultar a loja.");
    } finally {
      setDetailLoading(false);
    }
  }

  async function confirmDecision(event) {
    event.preventDefault();
    if (!selected || !decision || processing) return;
    if (decision === "rejeitar" && reason.trim().length < 3) {
      setDecisionError("Informe um motivo com pelo menos 3 caracteres.");
      return;
    }

    setProcessing(true);
    setDecisionError("");
    try {
      const updated = decision === "aprovar"
        ? await approveAdminStore(selected.id)
        : await rejectAdminStore(selected.id, reason.trim());
      setSelected((current) => ({ ...current, ...updated }));
      setStores((current) => current.map((store) => (
        store.id === updated.id ? { ...store, ...updated } : store
      )).filter((store) => !statusFilter || store.status === statusFilter));
      setDecision(null);
      setReason("");
      notify?.(`Loja ${updated.status === "aprovada" ? "aprovada" : "rejeitada"} com sucesso.`);
    } catch (err) {
      setDecisionError(err.message || "Não foi possível registrar a decisão.");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <>
      <section className="panel admin-stores-panel">
        <div className="admin-stores-toolbar">
          <div>
            <h2>Lojas cadastradas</h2>
            <p className="muted">Consulte os dados e o catálogo antes de decidir.</p>
          </div>
          <label>
            Status
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">Todos</option>
              <option value="pendente">Pendentes</option>
              <option value="aprovada">Aprovadas</option>
              <option value="rejeitada">Rejeitadas</option>
            </select>
          </label>
        </div>

        {loading && <p>Carregando lojas...</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {!loading && !error && stores.length === 0 && <p>Nenhuma loja encontrada.</p>}
        {!loading && !error && stores.map((store) => (
          <article className="admin-row admin-store-row" key={store.id}>
            <div>
              <span className={`admin-status status-${store.status}`}>
                {STATUS_LABELS[store.status] || store.status}
              </span>
              <h3>{store.nome_loja}</h3>
              <p>{store.endereco_cidade} - {store.endereco_uf}</p>
              <small>Cadastrada em {new Date(store.criado_em).toLocaleDateString("pt-BR")}</small>
            </div>
            <button className="primary" onClick={() => openStore(store)}>Analisar loja</button>
          </article>
        ))}
      </section>

      {detailLoading && <section className="panel section-space"><p>Carregando detalhes e catálogo...</p></section>}
      {detailError && (
        <section className="panel section-space">
          <p className="error" role="alert">{detailError}</p>
          <button className="outline" onClick={() => setDetailError("")}>Fechar</button>
        </section>
      )}

      {selected && (
        <section className="panel section-space admin-store-detail">
          <header className="admin-store-detail-header">
            <div>
              <span className={`admin-status status-${selected.status}`}>
                {STATUS_LABELS[selected.status] || selected.status}
              </span>
              <h2>{selected.nome_loja}</h2>
              <p>{selected.descricao || "Descrição não informada."}</p>
            </div>
            {selected.logo_url && <img src={selected.logo_url} alt={`Logo de ${selected.nome_loja}`} />}
          </header>

          <dl className="admin-store-facts">
            <div><dt>Lojista</dt><dd>{selected.lojista.nome_completo}</dd></div>
            <div><dt>Telefone do lojista</dt><dd>{selected.lojista.telefone || "Não informado"}</dd></div>
            <div><dt>Endereço</dt><dd>{address(selected)}</dd></div>
            <div><dt>WhatsApp comercial</dt><dd>{selected.whatsapp}</dd></div>
            <div><dt>Instagram</dt><dd>{selected.instagram || "Não informado"}</dd></div>
            <div><dt>Produtos</dt><dd>{selected.quantidade_produtos}</dd></div>
          </dl>

          {selected.motivo_rejeicao && (
            <p className="error"><strong>Motivo da rejeição:</strong> {selected.motivo_rejeicao}</p>
          )}

          <div className="admin-catalog-heading">
            <h3>Catálogo da loja</h3>
            <span>{selected.quantidade_produtos} produto(s)</span>
          </div>
          {selected.produtos.length === 0 ? (
            <p>Esta loja ainda não possui produtos cadastrados.</p>
          ) : (
            <div className="admin-product-grid">
              {selected.produtos.map((product) => (
                <article className="admin-product-card" key={product.id}>
                  {product.foto_principal_url ? (
                    <img src={product.foto_principal_url} alt={product.titulo} />
                  ) : <div className="admin-product-placeholder">Sem imagem</div>}
                  <div>
                    <span className="eyebrow muted">{product.categoria}</span>
                    <h4>{product.titulo}</h4>
                    <p>{product.descricao || "Sem descrição."}</p>
                    <strong>{money(product.preco_promocional ?? product.preco_base)}</strong>
                    {product.preco_promocional != null && <s>{money(product.preco_base)}</s>}
                    <small>{product.ativo ? "Produto ativo" : "Produto inativo"}</small>
                    <div className="admin-product-variations">
                      {product.variacoes.length > 0
                        ? product.variacoes.map((variation) => (
                            <span key={variation.id}>
                              {variation.tamanho || variation.cor || variation.sku || "Variação"}
                            </span>
                          ))
                        : <span>Sem variações</span>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="modal-actions admin-decision-actions">
            <button className="outline" onClick={() => setSelected(null)}>Fechar análise</button>
            {selected.status === "pendente" && (
              <>
                <button className="primary red" disabled={processing} onClick={() => setDecision("rejeitar")}>Reprovar</button>
                <button className="primary" disabled={processing} onClick={() => setDecision("aprovar")}>Aprovar</button>
              </>
            )}
          </div>
        </section>
      )}

      {decision && selected && (
        <Modal title={decision === "aprovar" ? "Aprovar loja?" : "Reprovar loja?"} onClose={() => !processing && setDecision(null)}>
          <p>Confirme a decisão para <strong>{selected.nome_loja}</strong>.</p>
          <form onSubmit={confirmDecision}>
            {decision === "rejeitar" && (
              <Field label="Motivo da reprovação">
                <textarea value={reason} minLength={3} maxLength={1000} required disabled={processing} onChange={(event) => setReason(event.target.value)} />
              </Field>
            )}
            {decisionError && <p className="error" role="alert">{decisionError}</p>}
            <div className="modal-actions">
              <button type="button" className="outline" disabled={processing} onClick={() => setDecision(null)}>Cancelar</button>
              <button type="submit" className={decision === "rejeitar" ? "primary red" : "primary"} disabled={processing}>
                {processing ? "Processando..." : "Confirmar decisão"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
