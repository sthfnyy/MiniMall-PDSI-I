import React, { useState, useEffect, useRef } from "react";
import {
  Store,
  MapPin,
  Phone,
  Clock,
  Instagram,
  Tag,
  FileText,
  Save,
  CheckCircle2,
  Clock3,
  AlertTriangle,
  ExternalLink,
  RotateCcw,
  Send,
  Upload,
  Trash2,
} from "lucide-react";
import { Field, PageTitle } from "../../components/ui";
import StoreIdentity from "../../components/StoreIdentity";
import {
  getMerchantStore,
  saveMerchantStore,
  fetchMerchantStore,
  fetchMerchantCategories,
  createMerchantStore,
  updateMerchantStore,
  requestStoreApproval,
  uploadMerchantStoreLogo,
  deleteMerchantStoreLogo,
} from "../../services/merchant";
import MerchantNav from "./MerchantNav";

export default function StoreSettings({
  user,
  data,
  onSaveStore,
  go,
  notify,
  useRealApi = false,
  fetchStoreFn = fetchMerchantStore,
  fetchCategoriesFn = fetchMerchantCategories,
  createStoreFn = createMerchantStore,
  updateStoreFn = updateMerchantStore,
  requestApprovalFn = requestStoreApproval,
  uploadLogoFn = uploadMerchantStoreLogo,
  deleteLogoFn = deleteMerchantStoreLogo,
}) {
  const demoStore = getMerchantStore(data, user);
  const [realStore, setRealStore] = useState(null);
  const [categoriesList, setCategoriesList] = useState([]);
  const [isLoading, setIsLoading] = useState(useRealApi);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isRequestingApproval, setIsRequestingApproval] = useState(false);
  const [error, setError] = useState("");
  const logoInputRef = useRef(null);

  const currentStore = useRealApi ? realStore : demoStore;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [address, setAddress] = useState("");
  const [category, setCategory] = useState("");
  const [hours, setHours] = useState("");
  const [instagram, setInstagram] = useState("");
  const [logoUrl, setLogoUrl] = useState("");

  // Fetch store data and categories from backend API if in real API mode
  useEffect(() => {
    let active = true;

    if (!useRealApi) {
      setIsLoading(false);
      return () => {
        active = false;
      };
    }

    setIsLoading(true);
    setError("");

    Promise.all([
      fetchStoreFn(),
      fetchCategoriesFn().catch(() => []),
    ])
      .then(([store, categories]) => {
        if (!active) return;
        setRealStore(store);
        setCategoriesList(categories || []);
        if (store && onSaveStore) {
          onSaveStore(store);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Erro ao carregar os dados da loja.");
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [useRealApi, fetchStoreFn, fetchCategoriesFn]);

  const categoriesOptions = useRealApi
    ? categoriesList.map((c) => ({ id: c.id, name: c.name || c.nome }))
    : (data?.categories || []).map((cat) => ({ id: cat, name: cat }));

  // Sync form inputs when currentStore or categories change
  useEffect(() => {
    if (currentStore) {
      setName(currentStore.nome_loja || currentStore.name || "");
      setDescription(currentStore.descricao ?? currentStore.description ?? "");
      setWhatsapp(currentStore.whatsapp || "");
      setAddress(currentStore.address || currentStore.endereco_logradouro || "");
      setCategory(
        useRealApi
          ? currentStore.categoryId || currentStore.categoria_id || ""
          : currentStore.category || data?.categories?.[0] || "",
      );
      setHours(currentStore.hours || "");
      setInstagram(currentStore.instagram || "");
      setLogoUrl(currentStore.logo_url || currentStore.logo || "");
    } else {
      setName(user?.name && user?.name !== "Dona Flor" ? user?.name : "");
      setDescription("");
      setWhatsapp("");
      setAddress("");
      setCategory(useRealApi ? "" : data?.categories?.[0] || "");
      setHours("");
      setInstagram("");
      setLogoUrl("");
    }
    setError("");
  }, [currentStore, user, data?.categories, useRealApi]);

  function handleReset() {
    if (currentStore) {
      setName(currentStore.nome_loja || currentStore.name || "");
      setDescription(currentStore.descricao ?? currentStore.description ?? "");
      setWhatsapp(currentStore.whatsapp || "");
      setAddress(currentStore.address || currentStore.endereco_logradouro || "");
      setCategory(
        useRealApi
          ? currentStore.categoryId || currentStore.categoria_id || ""
          : currentStore.category || data?.categories?.[0] || "",
      );
      setHours(currentStore.hours || "");
      setInstagram(currentStore.instagram || "");
      setLogoUrl(currentStore.logo_url || currentStore.logo || "");
    } else {
      setName("");
      setDescription("");
      setWhatsapp("");
      setAddress("");
      setCategory(useRealApi ? "" : data?.categories?.[0] || "");
      setHours("");
      setInstagram("");
      setLogoUrl("");
    }
    setError("");
  }

  async function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Por favor, selecione um arquivo de imagem válido (PNG, JPG, WEBP).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("O logo deve ter no máximo 5MB.");
      return;
    }

    setError("");

    if (useRealApi) {
      if (!currentStore) {
        setError("Cadastre a loja primeiro para enviar o logo.");
        return;
      }
      setIsUploadingLogo(true);
      try {
        const updated = await uploadLogoFn(file);
        setRealStore(updated);
        setLogoUrl(updated?.logo_url || "");
        if (onSaveStore && updated) onSaveStore(updated);
        if (notify) notify("Logo da loja atualizado com sucesso!");
      } catch (err) {
        setError(err.message || "Não foi possível enviar o logo da loja.");
      } finally {
        setIsUploadingLogo(false);
      }
    } else {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target.result;
        setLogoUrl(dataUrl);
        if (currentStore && onSaveStore) {
          onSaveStore({ ...currentStore, logo_url: dataUrl, logo: dataUrl });
        }
      };
      reader.readAsDataURL(file);
    }
  }

  async function handleLogoDelete() {
    setError("");
    if (useRealApi) {
      if (!currentStore) return;
      setIsUploadingLogo(true);
      try {
        const updated = await deleteLogoFn();
        setRealStore(updated);
        setLogoUrl("");
        if (onSaveStore && updated) onSaveStore(updated);
        if (notify) notify("Logo removido com sucesso.");
      } catch (err) {
        setError(err.message || "Não foi possível remover o logo da loja.");
      } finally {
        setIsUploadingLogo(false);
      }
    } else {
      setLogoUrl("");
      if (currentStore && onSaveStore) {
        onSaveStore({ ...currentStore, logo_url: null, logo: "" });
      }
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setIsSaving(true);

    try {
      const payload = {
        name,
        description,
        whatsapp,
        address,
        category: useRealApi ? "" : category,
        categoryId: useRealApi ? category || null : undefined,
        hours,
        instagram,
        logo_url: logoUrl || null,
      };

      if (useRealApi) {
        let saved;
        const isNew = !currentStore;
        if (currentStore) {
          saved = await updateStoreFn(payload);
        } else {
          saved = await createStoreFn(payload);
        }

        setRealStore(saved);
        if (onSaveStore) onSaveStore(saved);

        const msg = isNew
          ? "Loja cadastrada com sucesso! Ela foi enviada para análise."
          : "Dados da loja atualizados com sucesso!";
        if (notify) notify(msg);
      } else {
        const result = saveMerchantStore(data, user, payload);
        if (onSaveStore) {
          onSaveStore(result.store);
        }

        const msg = result.isNew
          ? "Loja cadastrada com sucesso! Ela foi enviada para análise."
          : "Dados da loja atualizados com sucesso!";
        if (notify) notify(msg);
      }
    } catch (err) {
      setError(err.message || "Erro ao salvar as configurações da loja.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRequestApproval() {
    setError("");
    setIsRequestingApproval(true);

    try {
      if (useRealApi) {
        const updated = await requestApprovalFn();
        setRealStore(updated);
        if (onSaveStore) onSaveStore(updated);
      } else if (currentStore) {
        currentStore.status = "pendente";
        currentStore.motivo_rejeicao = null;
        if (onSaveStore) onSaveStore({ ...currentStore });
      }

      if (notify) notify("Solicitação de aprovação enviada com sucesso!");
    } catch (err) {
      setError(err.message || "Erro ao solicitar aprovação da loja.");
    } finally {
      setIsRequestingApproval(false);
    }
  }

  const isApproved = currentStore?.status === "aprovada";
  const isPending = currentStore?.status === "pendente";
  const isRejected = currentStore?.status === "rejeitada";

  return (
    <section className="consumer-page merchant-page">
      <PageTitle
        eyebrow="PAINEL DO LOJISTA"
        title="Configuração da Loja"
        text="Cadastre e mantenha atualizadas as informações da sua loja para os clientes no MiniMall."
      />

      <MerchantNav current="configuracao" go={go} />

      {isLoading ? (
        <div className="merchant-loading-state" role="status">
          <p>Carregando dados da loja…</p>
        </div>
      ) : (
        <>
          {currentStore ? (
            <div className="merchant-status-banner">
              <div className="merchant-identity-preview">
                <StoreIdentity store={currentStore} />
                <div>
                  <div className="merchant-title-row">
                    <h2>{currentStore.name}</h2>
                    {isApproved && (
                      <span className="status-badge approved">
                        <CheckCircle2 size={14} /> Aprovada
                      </span>
                    )}
                    {isPending && (
                      <span className="status-badge pending">
                        <Clock3 size={14} /> Pendente de aprovação
                      </span>
                    )}
                    {isRejected && (
                      <span className="status-badge rejected">
                        <AlertTriangle size={14} /> Rejeitada
                      </span>
                    )}
                  </div>
                  <p className="muted merchant-status-desc">
                    {isApproved &&
                      "Sua loja está ativa e visível para todos os consumidores na vitrine."}
                    {isPending &&
                      "Seu cadastro está aguardando aprovação da administração para ser exibido na vitrine pública."}
                    {isRejected &&
                      (currentStore.motivo_rejeicao
                        ? `Motivo: ${currentStore.motivo_rejeicao}. Ajuste as informações abaixo e solicite aprovação novamente.`
                        : "Sua loja precisa de revisões. Ajuste as informações abaixo e solicite aprovação novamente.")}
                  </p>
                </div>
              </div>

              <div className="merchant-status-actions">
                {isApproved && (
                  <button
                    type="button"
                    className="secondary merchant-view-btn"
                    onClick={() => go(`loja/${currentStore.id}`)}
                  >
                    <ExternalLink size={16} />
                    Ver na vitrine pública
                  </button>
                )}
                {isRejected && (
                  <button
                    type="button"
                    className="primary merchant-approval-btn"
                    onClick={handleRequestApproval}
                    disabled={isRequestingApproval || isSaving}
                  >
                    <Send size={16} />
                    {isRequestingApproval
                      ? "Solicitando…"
                      : "Solicitar aprovação"}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="merchant-empty-notice">
              <Store size={32} />
              <div>
                <h3>Cadastre sua loja</h3>
                <p>
                  Preencha os campos abaixo para registrar seu estabelecimento no
                  MiniMall e começar a divulgar seus produtos.
                </p>
              </div>
            </div>
          )}

          <div className="consumer-profile-card merchant-form-card">
            <form onSubmit={handleSubmit} className="merchant-form">
              <div className="merchant-form-section">
                <h3>Informações Básicas</h3>
                <p className="muted">
                  Esses dados identificam sua loja na busca e na página do estabelecimento.
                </p>

                <div className="merchant-grid">
                  <Field label="Nome da loja *">
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: Flor de Lis Modas"
                    />
                  </Field>

                  <Field label="Categoria principal">
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      {useRealApi && (
                        <option value="">Selecione uma categoria</option>
                      )}
                      {categoriesOptions.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <div className="merchant-logo-section" style={{ marginTop: "16px", display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                  <StoreIdentity
                    store={{
                      id: currentStore?.id || 1,
                      name: name || currentStore?.name || "Loja",
                      logo_url: logoUrl,
                    }}
                  />
                  <div>
                    <input
                      type="file"
                      ref={logoInputRef}
                      style={{ display: "none" }}
                      accept="image/png, image/jpeg, image/webp"
                      onChange={handleLogoUpload}
                      disabled={isUploadingLogo || isSaving}
                    />
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => logoInputRef.current?.click()}
                        disabled={isUploadingLogo || isSaving || (useRealApi && !currentStore)}
                      >
                        <Upload size={16} />
                        {isUploadingLogo
                          ? "Enviando logo…"
                          : logoUrl
                            ? "Trocar logo"
                            : "Enviar logo da loja"}
                      </button>
                      {logoUrl && (
                        <button
                          type="button"
                          className="secondary"
                          onClick={handleLogoDelete}
                          disabled={isUploadingLogo || isSaving}
                        >
                          <Trash2 size={16} />
                          Remover logo
                        </button>
                      )}
                    </div>
                    <p className="muted" style={{ marginTop: "6px", fontSize: "13px" }}>
                      {useRealApi && !currentStore
                        ? "Salve os dados da loja primeiro para habilitar o envio do logo."
                        : "JPG, PNG ou WEBP até 5MB. Exibido na vitrine e na página da sua loja."}
                    </p>
                  </div>
                </div>

                <Field label="Descrição da loja">
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Conte brevemente sobre o seu negócio, tipos de produtos comercializados ou diferenciais..."
                  />
                </Field>
              </div>

              <div className="merchant-form-section">
                <h3>Contato e Localização</h3>
                <p className="muted">
                  Canais diretos para os clientes conversarem com você e encontrarem seu endereço físico.
                </p>

                <div className="merchant-grid">
                  <Field label="WhatsApp para atendimento *">
                    <input
                      type="tel"
                      required
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="(89) 99999-9999"
                    />
                  </Field>

                  <Field label="Instagram (opcional)">
                    <input
                      type="text"
                      value={instagram}
                      onChange={(e) => setInstagram(e.target.value)}
                      placeholder="@sualoja ou link do perfil"
                    />
                  </Field>
                </div>

                <Field label="Localização / Endereço completo *">
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Ex: Rua Coronel Francisco Santos, 120, Centro, Picos – PI"
                  />
                </Field>

                <Field label="Horário de funcionamento">
                  <input
                    type="text"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    placeholder="Ex: Segunda a sexta, 8h às 18h · Sábado, 8h às 13h"
                  />
                </Field>
              </div>

              {error && (
                <div className="error-banner" role="alert">
                  <AlertTriangle size={18} />
                  <span>{error}</span>
                </div>
              )}

              <div className="consumer-form-actions merchant-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={handleReset}
                  disabled={isSaving || isRequestingApproval}
                >
                  <RotateCcw size={16} />
                  Descartar alterações
                </button>

                <button
                  type="submit"
                  className="primary"
                  disabled={isSaving || isRequestingApproval}
                >
                  <Save size={16} />
                  {isSaving
                    ? "Salvando…"
                    : currentStore
                      ? "Salvar alterações"
                      : "Cadastrar loja"}
                </button>
              </div>
            </form>
          </div>
        </>
      )}
    </section>
  );
}
