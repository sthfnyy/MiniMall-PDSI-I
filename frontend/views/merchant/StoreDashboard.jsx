import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Eye,
  MessageSquareText,
  Package,
  RefreshCw,
  Star,
  TrendingUp,
} from "lucide-react";

import { Empty, PageTitle } from "../../components/ui";
import { money } from "../../services/catalog";
import {
  calculateReviewsSummary,
  fetchMerchantMetrics,
  getMerchantStore,
  getStoreProducts,
  getStoreReviews,
} from "../../services/merchant";
import MerchantNav from "./MerchantNav";

function buildDemoMetrics(data, user) {
  const store = getMerchantStore(data, user);
  const products = store ? getStoreProducts(data, store.id) : [];
  const reviews = store ? getStoreReviews(data?.reviews, store.id) : [];
  const summary = calculateReviewsSummary(reviews);

  return {
    total_produtos: products.length,
    produtos_ativos: products.filter((p) => p.active !== false).length,
    visualizacoes_loja: 0,
    visualizacoes_produtos: 0,
    visualizacoes_total: 0,
    visualizacoes_30_dias: 0,
    intencoes_total: 0,
    intencoes_pendentes: 0,
    intencoes_confirmadas: 0,
    intencoes_nao_reconhecidas: 0,
    taxa_conversao: 0,
    avaliacoes_total: summary.total,
    nota_media: Number(summary.average) || 0,
    produtos_mais_visualizados: [],
  };
}

export default function StoreDashboard({
  user,
  data,
  go,
  useRealApi = false,
  fetchMetricsFn = fetchMerchantMetrics,
}) {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(useRealApi);
  const [error, setError] = useState("");

  const loadMetrics = useCallback(async () => {
    if (!useRealApi) {
      setMetrics(buildDemoMetrics(data, user));
      setLoading(false);
      setError("");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const response = await fetchMetricsFn();
      setMetrics(response);
    } catch (err) {
      setError(err.message || "Não foi possível carregar as métricas da loja.");
    } finally {
      setLoading(false);
    }
  }, [useRealApi, data, user, fetchMetricsFn]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  return (
    <section className="consumer-page merchant-page">
      <PageTitle
        eyebrow="PAINEL DO LOJISTA"
        title="Visão Geral da Loja"
        text="Acompanhe visualizações, catálogo, intenções de contato e avaliações recebidas."
      />

      <MerchantNav current="painel" go={go} />

      {error && (
        <div className="empty-catalog-alert" role="alert" style={{ marginBottom: "20px" }}>
          <AlertTriangle size={20} />
          <div>
            <strong>Erro ao carregar métricas</strong>
            <p>{error}</p>
          </div>
          <button
            className="secondary"
            type="button"
            style={{ marginLeft: "auto" }}
            onClick={loadMetrics}
          >
            <RefreshCw size={14} /> Tentar novamente
          </button>
        </div>
      )}

      {loading ? (
        <div className="merchant-loading-state" role="status">
          <p>Carregando métricas da loja…</p>
        </div>
      ) : metrics ? (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: "16px",
              marginBottom: "24px",
            }}
          >
            <article className="panel" style={{ padding: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                <Eye size={18} />
                <span className="eyebrow muted">Visualizações</span>
              </div>
              <strong style={{ fontSize: "28px", display: "block" }}>
                {metrics.visualizacoes_total}
              </strong>
              <p className="muted" style={{ margin: "6px 0 0", fontSize: "13px" }}>
                {metrics.visualizacoes_30_dias} nos últimos 30 dias ({metrics.visualizacoes_loja} na loja · {metrics.visualizacoes_produtos} em produtos)
              </p>
            </article>

            <article className="panel" style={{ padding: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                <Package size={18} />
                <span className="eyebrow muted">Produtos</span>
              </div>
              <strong style={{ fontSize: "28px", display: "block" }}>
                {metrics.produtos_ativos} / {metrics.total_produtos}
              </strong>
              <p className="muted" style={{ margin: "6px 0 0", fontSize: "13px" }}>
                Produtos ativos na vitrine pública
              </p>
            </article>

            <article className="panel" style={{ padding: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                <MessageSquareText size={18} />
                <span className="eyebrow muted">Intenções de contato</span>
              </div>
              <strong style={{ fontSize: "28px", display: "block" }}>
                {metrics.intencoes_total}
              </strong>
              <p className="muted" style={{ margin: "6px 0 0", fontSize: "13px" }}>
                {metrics.intencoes_confirmadas} confirmadas · {metrics.intencoes_pendentes} pendentes · conversão {metrics.taxa_conversao}%
              </p>
            </article>

            <article className="panel" style={{ padding: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                <Star size={18} />
                <span className="eyebrow muted">Avaliações</span>
              </div>
              <strong style={{ fontSize: "28px", display: "block" }}>
                {Number(metrics.nota_media || 0).toFixed(1)}
              </strong>
              <p className="muted" style={{ margin: "6px 0 0", fontSize: "13px" }}>
                {metrics.avaliacoes_total}{" "}
                {metrics.avaliacoes_total === 1 ? "avaliação recebida" : "avaliações recebidas"}
              </p>
            </article>
          </div>

          <div className="panel" style={{ padding: "24px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap", marginBottom: "16px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <TrendingUp size={18} />
                <h3 style={{ margin: 0 }}>Produtos mais visualizados</h3>
              </div>
              <button
                type="button"
                className="secondary small"
                onClick={() => go("lojista/produtos")}
              >
                Gerenciar catálogo
              </button>
            </div>

            {metrics.produtos_mais_visualizados?.length > 0 ? (
              <div style={{ display: "grid", gap: "12px" }}>
                {metrics.produtos_mais_visualizados.map((item, idx) => (
                  <div
                    key={item.produto_id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "12px",
                      padding: "12px",
                      border: "1px solid var(--line, #e5e7eb)",
                      borderRadius: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <strong>#{idx + 1}</strong>
                      {item.foto_principal_url && (
                        <img
                          src={item.foto_principal_url}
                          alt={item.titulo}
                          style={{ width: "44px", height: "44px", objectFit: "cover", borderRadius: "6px" }}
                        />
                      )}
                      <div>
                        <strong>{item.titulo}</strong>
                        <p className="muted" style={{ margin: "2px 0 0", fontSize: "13px" }}>
                          {money(Number(item.preco_promocional || item.preco_base))}
                        </p>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <span className="status-badge approved">
                        <Eye size={14} /> {item.visualizacoes}{" "}
                        {item.visualizacoes === 1 ? "visualização" : "visualizações"}
                      </span>
                      <button
                        type="button"
                        className="secondary small"
                        onClick={() => go(`lojista/produtos/editar/${item.produto_id}`)}
                      >
                        Editar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                title="Sem visualizações de produtos registradas"
                text="Assim que os consumidores visitarem seus produtos na vitrine, o ranking aparecerá aqui."
              />
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}
