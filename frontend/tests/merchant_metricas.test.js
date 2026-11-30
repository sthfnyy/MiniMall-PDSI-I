import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizeStoreFromApi,
  createMerchantStore,
  updateMerchantStore,
  uploadMerchantStoreLogo,
  deleteMerchantStoreLogo,
  uploadMerchantProductGalleryPhoto,
  deleteMerchantProductGalleryPhoto,
  fetchMerchantMetrics,
} from "../services/merchant.js";
import { adaptConsumerCatalog } from "../services/catalogApi.js";

test("normalizeStoreFromApi inclui categoria e logo da loja", () => {
  const store = normalizeStoreFromApi({
    id: "loja-1",
    nome_loja: "Flor de Lis",
    whatsapp: "89999999999",
    endereco_cidade: "Picos",
    endereco_uf: "PI",
    logo_url: "https://cdn.example.com/logo.png",
    categoria_id: "cat-1",
    categoria_nome: "Vestuário",
    status: "aprovada",
  });

  assert.equal(store.categoryId, "cat-1");
  assert.equal(store.category, "Vestuário");
  assert.equal(store.logo_url, "https://cdn.example.com/logo.png");
  assert.equal(store.logo, "https://cdn.example.com/logo.png");
});

test("createMerchantStore e updateMerchantStore enviam categoria_id", async () => {
  const calls = [];
  const fakeRequest = async (url, options) => {
    calls.push({ url, method: options?.method, body: JSON.parse(options.body) });
    return {
      id: "loja-1",
      nome_loja: "Flor de Lis",
      whatsapp: "89999999999",
      endereco_cidade: "Picos",
      endereco_uf: "PI",
      categoria_id: "cat-1",
      categoria_nome: "Vestuário",
      status: "pendente",
    };
  };

  await createMerchantStore(
    {
      name: "Flor de Lis",
      whatsapp: "89999999999",
      address: "Rua Central, Picos - PI",
      categoryId: "cat-1",
    },
    fakeRequest,
  );
  assert.equal(calls[0].body.categoria_id, "cat-1");

  await updateMerchantStore(
    {
      name: "Flor de Lis",
      whatsapp: "89999999999",
      address: "Rua Central, Picos - PI",
      categoryId: "cat-2",
    },
    fakeRequest,
  );
  assert.equal(calls[1].body.categoria_id, "cat-2");
});

test("uploadMerchantStoreLogo e deleteMerchantStoreLogo chamam endpoints corretos", async () => {
  const calls = [];
  const fakeRequest = async (url, options = {}) => {
    calls.push({ url, method: options.method, body: options.body });
    return {
      id: "loja-1",
      nome_loja: "Flor de Lis",
      whatsapp: "89999999999",
      endereco_cidade: "Picos",
      endereco_uf: "PI",
      logo_url: options.method === "POST" ? "https://cdn.example.com/new.png" : null,
      status: "aprovada",
    };
  };

  const file = new Blob(["fake"], { type: "image/png" });
  const uploaded = await uploadMerchantStoreLogo(file, fakeRequest);
  assert.equal(calls[0].url, "/lojista/loja/logo");
  assert.equal(calls[0].method, "POST");
  assert.equal(uploaded.logo_url, "https://cdn.example.com/new.png");

  const deleted = await deleteMerchantStoreLogo(fakeRequest);
  assert.equal(calls[1].url, "/lojista/loja/logo");
  assert.equal(calls[1].method, "DELETE");
  assert.equal(deleted.logo_url, null);
});

test("upload e remoção de foto da galeria de produto usam endpoints corretos", async () => {
  const calls = [];
  const fakeRequest = async (url, options = {}) => {
    calls.push({ url, method: options.method });
    return { id: "foto-1", url: "https://cdn.example.com/foto.png" };
  };

  const file = new Blob(["fake"], { type: "image/jpeg" });
  await uploadMerchantProductGalleryPhoto("prod-1", file, fakeRequest);
  assert.equal(calls[0].url, "/lojista/produtos/prod-1/fotos");
  assert.equal(calls[0].method, "POST");

  await deleteMerchantProductGalleryPhoto("prod-1", "foto-1", fakeRequest);
  assert.equal(calls[1].url, "/lojista/produtos/prod-1/fotos/foto-1");
  assert.equal(calls[1].method, "DELETE");
});

test("fetchMerchantMetrics consulta /lojista/metricas", async () => {
  let calledUrl = "";
  const fakeRequest = async (url) => {
    calledUrl = url;
    return { visualizacoes_total: 120, taxa_conversao: 40.0 };
  };

  const res = await fetchMerchantMetrics(fakeRequest);
  assert.equal(calledUrl, "/lojista/metricas");
  assert.equal(res.visualizacoes_total, 120);
});

test("adaptConsumerCatalog preenche categoria da loja a partir de categoria_nome", () => {
  const catalog = adaptConsumerCatalog({
    lojas: [
      {
        id: "loja-1",
        nome_loja: "Flor de Lis",
        categoria_id: "cat-1",
        categoria_nome: "Vestuário",
        endereco_cidade: "Picos",
        endereco_uf: "PI",
        whatsapp: "89999999999",
        status: "aprovada",
      },
    ],
    produtos: [],
    categorias: [],
  });

  assert.equal(catalog.stores[0].categoryId, "cat-1");
  assert.equal(catalog.stores[0].category, "Vestuário");
});
