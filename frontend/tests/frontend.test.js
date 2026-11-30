import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { seed, rating } from "../services/catalog.js";
import { searchProducts } from "../services/search.js";
import {
  adaptConsumerCatalog,
  getAdminCatalog,
  getCatalogForRole,
  getConsumerCatalog,
  isRealCatalogId,
  loadCatalogForMode,
  roleUsesRealCatalog,
  selectCatalogHighlights,
} from "../services/catalogApi.js";
import {
  getAuthenticatedRoute,
  getPendingAuthenticatedRoute,
} from "../services/auth.js";
import {
  metrics,
  saveCategory,
  deleteCategory,
  moderateReview,
} from "../services/admin.js";
import {
  buildPurchaseContactMessage,
  createPurchaseIntent,
  createSingleFlightRunner,
  purchaseIntentErrorMessage,
  startPurchaseContact,
  whatsappLink,
} from "../services/contact.js";
import {
  saveConsumerProfile,
  updateConsumerProfile,
} from "../services/profile.js";
import {
  buildDemoConsumerPoints,
  getConsumerPoints,
  getConsumerPointsViewData,
  loadConsumerPoints,
} from "../services/points.js";
import {
  appendReviewPhoto,
  createConsumerReview,
  deleteConsumerReview,
  deleteConsumerReviewPhoto,
  getStoreReviews,
  getConsumerReviewEligibility,
  getReviewPhotos,
  getUserReviews,
  isBackendStoreId,
  listConsumerReviews,
  listStoreReviews,
  normalizeStoreReview,
  MAX_REVIEW_PHOTO_SIZE,
  removeReviewPhoto,
  publishReview,
  updateConsumerReview,
  uploadConsumerReviewPhoto,
  validateConsumerReviewPhoto,
} from "../services/reviews.js";
import {
  getMerchantStore,
  saveMerchantStore,
  validateStoreData,
  getStoreProducts,
  deleteStoreProduct,
  updateStoreProduct,
  createStoreProduct,
} from "../services/merchant.js";
const fresh = () => structuredClone(seed);

test("página da loja mantém APIs de avaliação exclusivas do consumidor", () => {
  const appSource = readFileSync(new URL("../App.jsx", import.meta.url), "utf8");
  const storePage = appSource.match(/<StorePage[\s\S]*?\/>/)?.[0] || "";

  assert.match(storePage, /useRealApi=\{useRealConsumerCatalog\}/);
});

test("página e formulário consultam compras elegíveis no backend", () => {
  const storeSource = readFileSync(new URL("../views/StorePage.jsx", import.meta.url), "utf8");
  const formSource = readFileSync(new URL("../views/consumer/ReviewForm.jsx", import.meta.url), "utf8");
  assert.match(storeSource, /getConsumerReviewEligibility/);
  assert.match(formSource, /fetchConsumerPurchaseIntents/);
  assert.match(formSource, /preview/);
  assert.match(formSource, /removePhoto/);
});

test("consulta de elegibilidade usa endpoint da loja", async () => {
  const calls = [];
  const result = await getConsumerReviewEligibility("loja-1", async (...args) => {
    calls.push(args);
    return { elegivel: true, ja_avaliou: false };
  });
  assert.deepEqual(result, { elegivel: true, ja_avaliou: false });
  assert.equal(calls[0][0], "/consumidor/avaliacoes/elegibilidade/loja-1");
});

const realCatalogPayload = () => ({
  lojas: [{
    id: "55c27b92-8108-4fb2-9ad0-28fc2441548c",
    nome_loja: "Loja Real",
    descricao: "Descrição real",
    endereco_cidade: "Iguatu",
    endereco_uf: "CE",
    whatsapp: "5588999999999",
    status: "aprovada",
  }],
  produtos: [{
    id: "74a94a6e-3b50-41c3-9689-698783f97e44",
    loja_id: "55c27b92-8108-4fb2-9ad0-28fc2441548c",
    categoria_id: "9c8bb3a9-c3a8-4d0a-b438-e33f6d82934d",
    titulo: "Produto Real",
    descricao: "Descrição",
    preco_base: "49.90",
    foto_principal_url: "https://example.com/produto.png",
    ativo: true,
  }],
  categorias: [{
    id: "9c8bb3a9-c3a8-4d0a-b438-e33f6d82934d",
    nome: "Categoria Real",
  }],
});

test("catálogo real chama /consumidor/catalogo", async () => {
  const calls = [];
  await getConsumerCatalog(async (...args) => {
    calls.push(args);
    return realCatalogPayload();
  });
  assert.deepEqual(calls, [["/consumidor/catalogo"]]);
});

test("catálogo real preserva UUIDs e vínculo produto para loja", () => {
  const payload = realCatalogPayload();
  const catalog = adaptConsumerCatalog(payload);
  assert.equal(catalog.stores[0].id, payload.lojas[0].id);
  assert.equal(catalog.products[0].id, payload.produtos[0].id);
  assert.equal(catalog.products[0].store, catalog.stores[0].id);
});

test("admin usa endpoint real e preserva preços e variações", async () => {
  const payload = realCatalogPayload();
  payload.produtos[0].preco_promocional = "79.90";
  payload.produtos[0].variacoes = [{ id: "v1", tamanho: "38", ativo: true }];
  const calls = [];

  const catalog = await getAdminCatalog(async (...args) => {
    calls.push(args);
    return payload;
  });

  assert.deepEqual(calls, [["/admin/catalogo"]]);
  assert.equal(catalog.products[0].sale, 79.9);
  assert.deepEqual(catalog.products[0].variations, ["38"]);
});

test("seleção do catálogo real inclui admin, consumidor e lojista, mas não visitante", async () => {
  assert.equal(roleUsesRealCatalog("admin"), true);
  assert.equal(roleUsesRealCatalog("consumidor"), true);
  assert.equal(roleUsesRealCatalog("lojista"), true);
  assert.equal(roleUsesRealCatalog(undefined), false);

  const calls = [];
  const request = async (url) => {
    calls.push(url);
    return realCatalogPayload();
  };
  await getCatalogForRole("admin", request);
  await getCatalogForRole("consumidor", request);
  await getCatalogForRole("lojista", request);
  assert.equal(await getCatalogForRole(undefined, request), null);
  assert.deepEqual(calls, ["/admin/catalogo", "/consumidor/catalogo", "/lojista/catalogo"]);
});

test("App não retorna admin ao catálogo demo/localStorage", () => {
  const appSource = readFileSync(new URL("../App.jsx", import.meta.url), "utf8");
  assert.match(appSource, /roleUsesRealCatalog\(backendProfile\?\.role\)/);
  assert.match(appSource, /getCatalogForRole\(catalogRole\)/);
  assert.doesNotMatch(appSource, /const useRealCatalog =[^;]+role === "consumidor"/);
});

test("catálogo real trata resposta vazia", () => {
  assert.deepEqual(adaptConsumerCatalog({ lojas: [], produtos: [], categorias: [] }), {
    stores: [], products: [], categories: [],
  });
});

test("erro da API de catálogo é propagado", async () => {
  await assert.rejects(
    getConsumerCatalog(async () => { throw new Error("Catálogo indisponível"); }),
    /Catálogo indisponível/,
  );
});

test("modo demo não chama catálogo real", async () => {
  let requested = false;
  assert.equal(await loadCatalogForMode(false, async () => {
    requested = true;
  }), null);
  assert.equal(requested, false);
});

test("loja real chega ao fluxo de avaliação com UUID válido", () => {
  const store = adaptConsumerCatalog(realCatalogPayload()).stores[0];
  assert.equal(isBackendStoreId(store.id), true);
});

test("IDs numéricos demo não são válidos para APIs reais", () => {
  assert.equal(isBackendStoreId(seed.stores[0].id), false);
  assert.equal(isRealCatalogId(seed.products[0].id), false);
});

test("produto real preserva UUID no payload de favoritos", async () => {
  const product = adaptConsumerCatalog(realCatalogPayload()).products[0];
  const calls = [];
  const { addConsumerFavorite } = await import("../services/favorites.js");
  await addConsumerFavorite(product.id, async (...args) => calls.push(args));
  assert.deepEqual(JSON.parse(calls[0][1].body), { produto_id: product.id });
});

test("Home real seleciona produtos disponíveis sem IDs numéricos fixos", () => {
  const products = ["a", "b", "c", "d", "e"].map((suffix) => ({
    id: `74a94a6e-3b50-41c3-9689-698783f97e4${suffix}`,
  }));
  assert.deepEqual(selectCatalogHighlights(products, true), products.slice(0, 4));
  assert.deepEqual(selectCatalogHighlights(fresh().products, false).map((p) => p.id), [2, 4, 3, 5]);
});

test("login autenticado redireciona somente após perfil definir a role", () => {
  assert.equal(getAuthenticatedRoute("consumidor"), "consumidor");
  assert.equal(getAuthenticatedRoute("lojista"), "lojista");
  assert.equal(getAuthenticatedRoute("admin"), "admin");
  assert.equal(getAuthenticatedRoute(undefined), "inicio");
});

test("redirecionamento pendente aguarda o perfil e independe da rota atual", () => {
  assert.equal(getPendingAuthenticatedRoute(true, null), null);
  assert.equal(getPendingAuthenticatedRoute(true, { role: undefined }), null);
  assert.equal(
    getPendingAuthenticatedRoute(true, { role: "consumidor" }),
    "consumidor",
  );
  assert.equal(
    getPendingAuthenticatedRoute(true, { role: "lojista" }),
    "lojista",
  );
  assert.equal(
    getPendingAuthenticatedRoute(true, { role: "admin" }),
    "admin",
  );
  assert.equal(
    getPendingAuthenticatedRoute(false, { role: "consumidor" }),
    null,
  );
});
test("vitrine combina busca sem acentos, loja, categoria e preço", () => {
  assert.deepEqual(
    searchProducts(fresh(), {
      query: "tenis",
      category: "Calçados",
      store: "2",
      min: "100",
      max: "200",
    }).map((p) => p.id),
    [2],
  );
  assert.equal(
    searchProducts(fresh(), { query: "tenis", store: "1" }).length,
    0,
  );
  assert.throws(
    () => searchProducts(fresh(), { min: "200", max: "100" }),
    /mínimo/,
  );
});
test("lojas pendentes e produtos excluídos ficam fora da vitrine", () => {
  const data = fresh();
  data.products.push({ ...data.products[0], id: 10, store: 5 });
  data.products[0].deleted = true;
  assert.ok(!searchProducts(data, {}).some((p) => [1, 10].includes(p.id)));
});
test("categorias são únicas e alterações preservam o vínculo com produtos", () => {
  const d = fresh();
  assert.throws(() => saveCategory(d, "vestuario"), /existe/);
  saveCategory(d, "Roupas", "Vestuário");
  assert.equal(d.products[0].category, "Roupas");
  assert.throws(() => deleteCategory(d, "Roupas"), /vinculados/);
  saveCategory(d, "Papelaria");
  deleteCategory(d, "Papelaria");
  assert.ok(!d.categories.includes("Papelaria"));
});
test("moderação de comentário e foto preserva a avaliação", () => {
  const d = fresh();
  moderateReview(d, 101, "comment", "Comentário impróprio");
  assert.equal(d.reviews.find((r) => r.id === 101).comment, "");
  assert.ok(d.reviews.find((r) => r.id === 101).photo);
  moderateReview(d, 101, "photo", "Foto imprópria");
  assert.equal(d.reviews.find((r) => r.id === 101).photo, "");
  assert.equal(d.reviews.length, 3);
  assert.equal(d.audit.length, 2);
});
test("remoção integral recalcula média e exige motivo", () => {
  const d = fresh();
  assert.throws(() => moderateReview(d, 101, "review", ""), /motivo/);
  moderateReview(d, 101, "review", "Conteúdo impróprio");
  assert.equal(rating(d, 1), "Sem avaliações");
  assert.equal(d.reviews.length, 2);
});
test("métricas distinguem lojas totais, pendências e usuários engajados", () => {
  const m = metrics(fresh());
  assert.equal(m.stores, 5);
  assert.equal(m.pending, 1);
  assert.equal(m.engaged, 3);
  assert.equal(m.engagement, 50);
  assert.equal(m.products, 6);
});
test("contato normaliza números brasileiros e rejeita ausentes ou inválidos", () => {
  assert.equal(whatsappLink("", "x"), null);
  assert.equal(whatsappLink("123456789", "x"), null);
  assert.equal(whatsappLink("12345678901234", "x"), null);

  const cases = [
    ["8999999999", "558999999999"],
    ["89999999999", "5589999999999"],
    ["558999999999", "558999999999"],
    ["5589999999999", "5589999999999"],
  ];
  for (const [input, expected] of cases) {
    assert.equal(new URL(whatsappLink(input, "x")).pathname, `/${expected}`);
  }

  const url = new URL(
    whatsappLink("55 89 99999-9999", "Olá! Camisa R$ 129,90 #produto/1"),
  );
  assert.equal(url.hostname, "wa.me");
  assert.equal(
    url.searchParams.get("text"),
    "Olá! Camisa R$ 129,90 #produto/1",
  );
});

test("intenção de contato envia produto e loja ao endpoint autenticado", async () => {
  const calls = [];
  const intent = { id: "intent-1", codigo: "MM-8F42" };
  const result = await createPurchaseIntent("product-1", "store-1", async (...args) => {
    calls.push(args);
    return intent;
  });

  assert.equal(result, intent);
  assert.equal(calls[0][0], "/consumidor/intencoes-compra");
  assert.equal(calls[0][1].method, "POST");
  assert.deepEqual(JSON.parse(calls[0][1].body), {
    produto_id: "product-1",
    loja_id: "store-1",
  });
});

test("WhatsApp abre somente depois do sucesso e inclui código e mensagem codificada", async () => {
  const events = [];
  const calls = [];
  const result = await startPurchaseContact({
    product: { id: "product-1", name: "Camisa Azul", priceLabel: "R$ 129,90" },
    store: { id: "store-1", whatsapp: "89 99999-9999" },
    origin: "http://127.0.0.1:5173",
    request: async (...args) => {
      calls.push(args);
      events.push("request");
      return { id: "intent-1", codigo: "MM-8F42" };
    },
    openWindow: (url) => events.push(["open", url]),
  });

  assert.equal(events[0], "request");
  assert.equal(events[1][0], "open");
  assert.equal(calls[0][0], "/consumidor/intencoes-compra");
  assert.deepEqual(JSON.parse(calls[0][1].body), {
    produto_id: "product-1",
    loja_id: "store-1",
  });
  assert.equal(result.status, "opened");
  assert.match(result.message, /Código do contato: MM-8F42/);
  assert.match(result.message, /Produto: Camisa Azul/);
  assert.match(result.message, /MiniMall: http:\/\/127\.0\.0\.1:5173\/#produto\/product-1/);
  const whatsappUrl = new URL(result.url);
  assert.equal(whatsappUrl.pathname, "/5589999999999");
  assert.equal(whatsappUrl.searchParams.get("text"), result.message);
});

test("erro ao registrar intenção não abre o WhatsApp", async () => {
  let opened = false;
  await assert.rejects(
    startPurchaseContact({
      product: { id: "product-1", name: "Camisa", priceLabel: "R$ 99,90" },
      store: { id: "store-1", whatsapp: "5589999999999" },
      origin: "http://127.0.0.1:5173",
      request: async () => { throw new Error("falha de rede"); },
      openWindow: () => { opened = true; },
    }),
    /falha de rede/,
  );
  assert.equal(opened, false);
});

test("cliques simultâneos compartilham uma única intenção e abertura", async () => {
  const run = createSingleFlightRunner();
  let requests = 0;
  let opens = 0;
  let release;
  const waiting = new Promise((resolve) => { release = resolve; });
  const operation = () => startPurchaseContact({
    product: { id: "product-1", name: "Camisa", priceLabel: "R$ 99,90" },
    store: { id: "store-1", whatsapp: "5589999999999" },
    origin: "http://127.0.0.1:5173",
    request: async () => {
      requests += 1;
      await waiting;
      return { codigo: "MM-1234" };
    },
    openWindow: () => { opens += 1; },
  });

  const first = run(operation);
  const second = run(operation);
  release();
  await Promise.all([first, second]);
  assert.equal(requests, 1);
  assert.equal(opens, 1);
});

test("loja sem WhatsApp mantém aviso sem criar intenção", async () => {
  let requested = false;
  let opened = false;
  const result = await startPurchaseContact({
    product: { id: "product-1", name: "Camisa", priceLabel: "R$ 99,90" },
    store: { id: "store-1", whatsapp: "" },
    origin: "http://127.0.0.1:5173",
    request: async () => { requested = true; },
    openWindow: () => { opened = true; },
  });

  assert.equal(result.status, "missing_whatsapp");
  assert.equal(requested, false);
  assert.equal(opened, false);
});

test("WhatsApp inválido não cria intenção nem abre janela", async () => {
  let requested = false;
  let opened = false;
  const result = await startPurchaseContact({
    product: { id: "product-1", name: "Camisa", priceLabel: "R$ 99,90" },
    store: { id: "store-1", whatsapp: "12345" },
    origin: "http://127.0.0.1:5173",
    request: async () => { requested = true; },
    openWindow: () => { opened = true; },
  });

  assert.equal(result.status, "missing_whatsapp");
  assert.equal(requested, false);
  assert.equal(opened, false);
});

test("mensagem de contato usa o formato solicitado", () => {
  const message = buildPurchaseContactMessage({
    productName: "Tênis",
    priceLabel: "R$ 200,00",
    code: "MM-AB12",
    productUrl: "https://minimall.test/#produto/1",
  });
  assert.equal(
    message,
    "Olá! Vi o produto Tênis por R$ 200,00 no MiniMall e gostaria de saber mais sobre ele.\n\nCódigo do contato: MM-AB12\n\nProduto: Tênis\nMiniMall: https://minimall.test/#produto/1\n\nAguardo informações sobre disponibilidade e condições de compra.",
  );
});

test("erros da intenção são traduzidos para mensagens compreensíveis", () => {
  assert.match(purchaseIntentErrorMessage({ status: 401 }), /sessão expirou/i);
  assert.match(purchaseIntentErrorMessage({ status: 404 }), /produto ou a loja/i);
  assert.match(purchaseIntentErrorMessage({ status: 422 }), /validar este produto/i);
  assert.match(purchaseIntentErrorMessage({ status: 500 }), /temporariamente indisponível/i);
  assert.match(purchaseIntentErrorMessage(new Error("Failed to fetch")), /conexão/i);
});
test("cadastro local preserva validações e não armazena a senha em texto", async () => {
  const values = new Map();
  globalThis.localStorage = {
    getItem: (k) => values.get(k) || null,
    setItem: (k, v) => values.set(k, v),
  };
  const { signUp } = await import("../services/auth.js");
  const users = fresh().users;
  await assert.rejects(
    signUp(users, {
      name: "Teste",
      email: "x@exemplo.com",
      role: "administrador",
      password: "Teste123!",
    }),
    /perfil/,
  );
  const user = await signUp(users, {
    name: "Teste",
    email: "teste@exemplo.com",
    role: "consumidor",
    password: "Teste123!",
  });
  users.push(user);
  assert.ok(![...values.values()].join("").includes("Teste123!"));
  await assert.rejects(
    signUp(users, {
      name: "Outro",
      email: user.email,
      role: "lojista",
      password: "Teste123!",
    }),
    /cadastrado/,
  );
});

test("login Supabase retorna usuário, sessão e access token", async () => {
  const { signIn } = await import("../services/auth.js");
  const session = { access_token: "jwt-teste", user: { id: "user-id" } };
  const client = {
    auth: {
      signInWithPassword: async (credentials) => {
        assert.deepEqual(credentials, {
          email: "teste@exemplo.com",
          password: "Senha123!",
        });
        return { data: { user: session.user, session }, error: null };
      },
    },
  };

  const result = await signIn(
    [],
    " teste@exemplo.com ",
    "Senha123!",
    client,
  );

  assert.equal(result.user.id, "user-id");
  assert.equal(result.session, session);
  assert.equal(result.accessToken, "jwt-teste");
});

test("login Supabase propaga erro de autenticação", async () => {
  const { signIn } = await import("../services/auth.js");
  const client = {
    auth: {
      signInWithPassword: async () => ({
        data: {},
        error: { message: "Invalid login credentials" },
      }),
    },
  };

  await assert.rejects(
    signIn([], "teste@exemplo.com", "invalida", client),
    /Invalid login credentials/,
  );
});

test("sessão Supabase existente pode ser restaurada", async () => {
  const { getCurrentSession } = await import("../services/auth.js");
  const session = { access_token: "jwt-restaurado" };
  const client = {
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
    },
  };

  assert.equal(await getCurrentSession(client), session);
});

test("estado inicial sem sessão retorna null", async () => {
  const { getCurrentSession } = await import("../services/auth.js");
  const client = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
    },
  };

  assert.equal(await getCurrentSession(client), null);
});

test("alterações de autenticação atualizam a sessão observada", async () => {
  const { observeAuthChanges } = await import("../services/auth.js");
  let listener;
  let unsubscribed = false;
  const client = {
    auth: {
      onAuthStateChange: (callback) => {
        listener = callback;
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                unsubscribed = true;
              },
            },
          },
        };
      },
    },
  };
  let observedSession;

  const stop = observeAuthChanges((session) => {
    observedSession = session;
  }, client);
  listener("TOKEN_REFRESHED", { access_token: "jwt-renovado" });

  assert.equal(observedSession.access_token, "jwt-renovado");
  listener("SIGNED_OUT", null);
  assert.equal(observedSession, null);
  stop();
  assert.equal(unsubscribed, true);
});

test("logout chama Supabase Auth", async () => {
  const { signOut } = await import("../services/auth.js");
  let called = false;
  const client = {
    auth: {
      signOut: async () => {
        called = true;
        return { error: null };
      },
    },
  };

  await signOut(client);
  assert.equal(called, true);
});

test("access token atual fica disponível para chamadas futuras", async () => {
  const { getAccessToken } = await import("../services/auth.js");
  const client = {
    auth: {
      getSession: async () => ({
        data: { session: { access_token: "jwt-atual" } },
        error: null,
      }),
    },
  };

  assert.equal(await getAccessToken(client), "jwt-atual");
});

test("favoritos do consumidor inicializam e refletem produtos aprovados", () => {
  const d = fresh();
  const caio = d.users.find((u) => u.id === "consumer");
  assert.ok(Array.isArray(caio.favorites));
  assert.deepEqual(caio.favorites, [2, 4]);

  const approved = d.stores.filter((s) => s.status === "aprovada");
  const activeProducts = d.products.filter(
    (p) => !p.deleted && approved.some((s) => s.id === p.store),
  );
  const favoriteProducts = activeProducts.filter((p) =>
    caio.favorites.some((id) => Number(id) === Number(p.id)),
  );
  assert.equal(favoriteProducts.length, 2);
  assert.deepEqual(favoriteProducts.map((p) => p.id), [2, 4]);

  // Se um produto for excluído, ele sai dos favoritos ativos
  d.products.find((p) => p.id === 2).deleted = true;
  const filteredAfterDelete = d.products
    .filter((p) => !p.deleted && approved.some((s) => s.id === p.store))
    .filter((p) => caio.favorites.some((id) => Number(id) === Number(p.id)));
  assert.equal(filteredAfterDelete.length, 1);
  assert.equal(filteredAfterDelete[0].id, 4);
});

test("API de favoritos lista, adiciona e remove produtos reais", async () => {
  const {
    addConsumerFavorite,
    deleteConsumerFavorite,
    listConsumerFavorites,
  } = await import("../services/favorites.js");
  const calls = [];
  const request = async (...args) => {
    calls.push(args);
    return args[1]?.method === "DELETE" ? null : [];
  };
  const productId = "product-1";

  await listConsumerFavorites(request);
  await addConsumerFavorite(productId, request);
  await deleteConsumerFavorite(productId, request);

  assert.deepEqual(calls[0], ["/consumidor/favoritos"]);
  assert.equal(calls[1][0], "/consumidor/favoritos");
  assert.equal(calls[1][1].method, "POST");
  assert.deepEqual(JSON.parse(calls[1][1].body), { produto_id: productId });
  assert.deepEqual(calls[2], [
    `/consumidor/favoritos/${productId}`,
    { method: "DELETE" },
  ]);
});

test("pontos do consumidor calculam saldo total, saldo por loja e histórico", () => {
  const d = fresh();
  assert.ok(Array.isArray(d.pontos_transacoes));

  // Validação dos campos do schema
  for (const t of d.pontos_transacoes) {
    assert.ok(t.id);
    assert.ok(t.usuario_id);
    assert.ok(t.loja_id);
    assert.ok(["credito", "resgate"].includes(t.tipo));
    assert.ok(typeof t.quantidade === "number" && t.quantidade > 0);
    assert.ok(t.criado_em);
  }

  // Filtragem das transações do consumidor Caio
  const caioTransactions = d.pontos_transacoes.filter(
    (t) => t.usuario_id === "consumer",
  );
  assert.equal(caioTransactions.length, 4);

  // Regra de saldo total: credito soma, resgate subtrai
  const total = caioTransactions.reduce((acc, t) => {
    return t.tipo === "credito" ? acc + t.quantidade : acc - t.quantidade;
  }, 0);
  assert.equal(total, 150); // 10 + 120 + 50 - 30 = 150

  // Regra de saldo por loja
  const saldoPorLoja = caioTransactions.reduce((acc, t) => {
    acc[t.loja_id] =
      (acc[t.loja_id] || 0) + (t.tipo === "credito" ? t.quantidade : -t.quantidade);
    return acc;
  }, {});

  assert.equal(saldoPorLoja[1], 100); // Dona Flor (1): 10 + 120 - 30 = 100
  assert.equal(saldoPorLoja[2], 50); // Passo Leve (2): 50

  // Regra da avaliação publicada: gera 10 pontos de crédito
  const reviewTransaction = caioTransactions.find((t) => t.avaliacao_id === 101);
  assert.ok(reviewTransaction);
  assert.equal(reviewTransaction.tipo, "credito");
  assert.equal(reviewTransaction.quantidade, 10);
  assert.equal(reviewTransaction.descricao, "Pontos por avaliação publicada");

  // Usuário sem transações (estado vazio)
  const emptyUserTransactions = d.pontos_transacoes.filter(
    (t) => t.usuario_id === "usuario_inexistente",
  );
  assert.equal(emptyUserTransactions.length, 0);
  const emptyTotal = emptyUserTransactions.reduce((acc, t) => {
    return t.tipo === "credito" ? acc + t.quantidade : acc - t.quantidade;
  }, 0);
  assert.equal(emptyTotal, 0);
});

test("minhas avaliações filtra pelo consumidor e ordena da mais recente", () => {
  const reviews = fresh().reviews;

  assert.deepEqual(
    getUserReviews(reviews, "sample1").map((review) => review.id),
    [101],
  );
  assert.deepEqual(getUserReviews(reviews, "usuario-inexistente"), []);

  const databaseFields = reviews.map(({ user, store, date, ...review }) => ({
    ...review,
    usuario_id: user,
    loja_id: store,
    criado_em: date,
  }));

  assert.deepEqual(
    getUserReviews(databaseFields, "sample3").map((review) => review.id),
    [103],
  );

  const sameUser = reviews.map((review) => ({
    ...review,
    user: "sample1",
  }));
  assert.deepEqual(
    getUserReviews(sameUser, "sample1").map((review) => review.id),
    [103, 102, 101],
  );
});

test("publicação cria avaliação vinculada e crédito mock de 10 pontos", () => {
  const data = fresh();
  const user = data.users.find((item) => item.id === "consumer");
  const store = data.stores.find((item) => item.id === 1);
  const reviewsBefore = data.reviews.length;
  const pointsBefore = data.pontos_transacoes.length;

  const result = publishReview(data, {
    user,
    store,
    rating: 5,
    comment: "  Atendimento excelente.  ",
  });

  assert.equal(data.reviews.length, reviewsBefore + 1);
  assert.equal(data.pontos_transacoes.length, pointsBefore + 1);
  assert.equal(result.review.user, user.id);
  assert.equal(result.review.store, store.id);
  assert.equal(result.review.rating, 5);
  assert.equal(result.review.comment, "Atendimento excelente.");
  assert.equal(result.review.photo, "");
  assert.match(result.review.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(result.pointsTransaction.usuario_id, user.id);
  assert.equal(result.pointsTransaction.loja_id, store.id);
  assert.equal(result.pointsTransaction.tipo, "credito");
  assert.equal(result.pointsTransaction.quantidade, 10);
  assert.equal(result.pointsTransaction.avaliacao_id, result.review.id);
  assert.equal(
    result.pointsTransaction.descricao,
    "Pontos por avaliação publicada",
  );
  assert.equal(getUserReviews(data.reviews, user.id).at(0).id, result.review.id);
  assert.ok(getStoreReviews(data.reviews, store.id).some(
    (review) => review.id === result.review.id,
  ));
  assert.ok(!getUserReviews(data.reviews, "sample1").some(
    (review) => review.id === result.review.id,
  ));
});

test("publicação rejeita perfil, nota e comentário inválidos", () => {
  const data = fresh();
  const user = data.users.find((item) => item.id === "consumer");
  const store = data.stores.find((item) => item.id === 1);
  const merchant = data.users.find((item) => item.id === "merchant");

  assert.throws(
    () => publishReview(data, { user, store, rating: 0, comment: "Texto" }),
    /1 a 5/,
  );
  assert.throws(
    () => publishReview(data, { user, store, rating: 6, comment: "Texto" }),
    /1 a 5/,
  );
  assert.throws(
    () => publishReview(data, { user, store, rating: 5, comment: "   " }),
    /comentário/,
  );
  assert.throws(
    () => publishReview(data, { user: merchant, store, rating: 5, comment: "Texto" }),
    /consumidores/,
  );
});

test("getMerchantStore localiza a loja vinculada ao lojista", () => {
  const data = fresh();
  const merchantUser = data.users.find((u) => u.id === "merchant");
  const store = getMerchantStore(data, merchantUser);

  assert.ok(store);
  assert.equal(store.id, 1);
  assert.equal(store.name, "Dona Flor");

  const consumerUser = data.users.find((u) => u.id === "consumer");
  assert.equal(getMerchantStore(data, consumerUser), null);
  assert.equal(getMerchantStore(data, null), null);
});

test("saveMerchantStore atualiza os dados da própria loja existente", () => {
  const data = fresh();
  const merchantUser = data.users.find((u) => u.id === "merchant");

  const updated = saveMerchantStore(data, merchantUser, {
    name: "Dona Flor Modas",
    description: "Nova descrição completa da loja de roupas.",
    whatsapp: "89981234567",
    address: "Rua Nova, 123, Centro, Picos – PI",
    category: "Vestuário",
    hours: "Segunda a sábado, 8h às 19h",
    instagram: "@donaflormodas",
  });

  assert.equal(updated.isNew, false);
  assert.equal(updated.store.id, 1);
  assert.equal(updated.store.name, "Dona Flor Modas");
  assert.equal(updated.store.description, "Nova descrição completa da loja de roupas.");
  assert.equal(updated.store.whatsapp, "89981234567");
  assert.equal(updated.store.address, "Rua Nova, 123, Centro, Picos – PI");
  assert.equal(updated.store.status, "aprovada"); // Preserva status aprovada existente
  assert.equal(updated.store.initials, "df");

  const fromData = data.stores.find((s) => s.id === 1);
  assert.equal(fromData.name, "Dona Flor Modas");
  assert.equal(fromData.whatsapp, "89981234567");
});

test("saveMerchantStore cadastra uma nova loja vinculada ao lojista com status pendente", () => {
  const data = fresh();
  const newMerchant = {
    id: "lojista-2",
    name: "Carlos Calçados",
    email: "carlos@exemplo.com",
    role: "lojista",
  };
  data.users.push(newMerchant);

  assert.equal(getMerchantStore(data, newMerchant), null);

  const result = saveMerchantStore(data, newMerchant, {
    name: "Picos Calçados",
    description: "Sapataria e calçados em couro.",
    whatsapp: "89994445555",
    address: "Avenida Central, 400, Canto da Várzea, Picos – PI",
    category: "Calçados",
    hours: "Segunda a sexta, 8h às 18h",
  });

  assert.equal(result.isNew, true);
  assert.ok(result.store.id > 5);
  assert.equal(result.store.owner, "lojista-2");
  assert.equal(result.store.name, "Picos Calçados");
  assert.equal(result.store.status, "pendente"); // Nova loja inicia pendente
  assert.equal(result.store.whatsapp, "89994445555");
  assert.equal(result.store.address, "Avenida Central, 400, Canto da Várzea, Picos – PI");
  assert.equal(result.store.initials, "pc");

  // Agora getMerchantStore localiza a nova loja
  const found = getMerchantStore(data, newMerchant);
  assert.ok(found);
  assert.equal(found.id, result.store.id);
});

test("saveMerchantStore valida campos obrigatórios (nome, WhatsApp e localização)", () => {
  const data = fresh();
  const merchantUser = data.users.find((u) => u.id === "merchant");

  // Nome inválido
  assert.throws(
    () =>
      saveMerchantStore(data, merchantUser, {
        name: " ",
        whatsapp: "89999999999",
        address: "Rua Centro",
      }),
    /nome da loja/,
  );

  // WhatsApp inválido
  assert.throws(
    () =>
      saveMerchantStore(data, merchantUser, {
        name: "Loja Teste",
        whatsapp: "123",
        address: "Rua Centro",
      }),
    /WhatsApp/,
  );

  // Localização / Endereço inválido
  assert.throws(
    () =>
      saveMerchantStore(data, merchantUser, {
        name: "Loja Teste",
        whatsapp: "89999999999",
        address: " ",
      }),
    /localização ou endereço/,
  );

  // Perfil não lojista
  const consumerUser = data.users.find((u) => u.id === "consumer");
  assert.throws(
    () =>
      saveMerchantStore(data, consumerUser, {
        name: "Loja Teste",
        whatsapp: "89999999999",
        address: "Rua Centro",
      }),
    /lojistas/,
  );
});

test("getStoreProducts lista somente os produtos ativos da loja do lojista", () => {
  const data = fresh();
  // Loja 1 possui produtos cadastrados no seed
  const store1Products = getStoreProducts(data, 1);
  assert.ok(store1Products.length > 0);
  assert.ok(store1Products.every((p) => p.store === 1 && !p.deleted));

  // Produtos de outra loja não aparecem
  const store2Products = getStoreProducts(data, 2);
  assert.ok(store2Products.every((p) => p.store === 2));

  // Produto marcado como excluído não deve constar
  data.products.find((p) => p.store === 1).deleted = true;
  const afterDelete = getStoreProducts(data, 1);
  assert.equal(afterDelete.length, store1Products.length - 1);
});

test("deleteStoreProduct marca o produto como excluído e o remove da listagem", () => {
  const data = fresh();
  const merchantUser = data.users.find((u) => u.id === "merchant");
  const storeProductsBefore = getStoreProducts(data, 1);
  const targetProduct = storeProductsBefore[0];

  deleteStoreProduct(data, merchantUser, targetProduct.id);

  assert.equal(targetProduct.deleted, true);
  const storeProductsAfter = getStoreProducts(data, 1);
  assert.equal(storeProductsAfter.length, storeProductsBefore.length - 1);
  assert.ok(!storeProductsAfter.some((p) => p.id === targetProduct.id));

  // Tentar excluir produto inexistente deve falhar
  assert.throws(
    () => deleteStoreProduct(data, merchantUser, 9999),
    /não encontrado/,
  );
});

test("updateStoreProduct edita com sucesso as informações do produto e valida regras", () => {
  const data = fresh();
  const merchantUser = data.users.find((u) => u.id === "merchant");
  const productToEdit = getStoreProducts(data, 1)[0];

  const result = updateStoreProduct(data, merchantUser, productToEdit.id, {
    name: "Camisa de Linho Atualizada",
    description: "Nova descrição do linho.",
    price: 199.9,
    sale: 149.9,
    category: "Vestuário",
    variations: "P, M, G, XG",
  });

  assert.equal(result.product.name, "Camisa de Linho Atualizada");
  assert.equal(result.product.price, 199.9);
  assert.equal(result.product.sale, 149.9);
  assert.deepEqual(result.product.variations, ["P", "M", "G", "XG"]);

  // Validação: nome vazio
  assert.throws(
    () =>
      updateStoreProduct(data, merchantUser, productToEdit.id, {
        name: "",
        price: 100,
      }),
    /nome do produto/,
  );

  // Validação: preço inválido
  assert.throws(
    () =>
      updateStoreProduct(data, merchantUser, productToEdit.id, {
        name: "Produto Válido",
        price: -10,
      }),
    /preço válido/,
  );

  // Validação: preço promocional maior ou igual ao preço de venda
  assert.throws(
    () =>
      updateStoreProduct(data, merchantUser, productToEdit.id, {
        name: "Produto Válido",
        price: 100,
        sale: 120,
      }),
    /menor que o preço original/,
  );
});

test("createStoreProduct adiciona um novo produto ao catálogo da loja", () => {
  const data = fresh();
  const merchantUser = data.users.find((u) => u.id === "merchant");
  const initialCount = getStoreProducts(data, 1).length;

  const result = createStoreProduct(data, merchantUser, {
    name: "Vestido Floral de Verão",
    description: "Vestido leve e estampado.",
    price: 180,
    sale: 150,
    category: "Vestuário",
    variations: "P, M",
    image: "/images/shirt.jpg",
  });

  assert.ok(result.product.id > 0);
  assert.equal(result.product.store, 1);
  assert.equal(result.product.name, "Vestido Floral de Verão");
  assert.equal(result.product.price, 180);
  assert.equal(result.product.sale, 150);
  assert.deepEqual(result.product.variations, ["P", "M"]);

  const updatedProducts = getStoreProducts(data, 1);
  assert.equal(updatedProducts.length, initialCount + 1);
  assert.ok(updatedProducts.some((p) => p.id === result.product.id));
});

test("createStoreProduct suporta upload de foto (data URL base64) e variações dinâmicas", () => {
  const data = fresh();
  const merchantUser = data.users.find((u) => u.id === "merchant");
  const fakeDataUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

  const result = createStoreProduct(data, merchantUser, {
    name: "Sapato Oxford Artesanal",
    description: "Confeccionado em couro legítimo.",
    price: 299.9,
    sale: 249.9,
    category: "Calçados",
    variations: ["38", "39", "40", "41", "Preto", "Café"],
    image: fakeDataUrl,
  });

  assert.equal(result.product.image, fakeDataUrl);
  assert.deepEqual(result.product.variations, ["38", "39", "40", "41", "Preto", "Café"]);
  assert.equal(result.product.sale, 249.9);
});

test("updateStoreProduct permite ativar e desativar promoção de preço", () => {
  const data = fresh();
  const merchantUser = data.users.find((u) => u.id === "merchant");
  const product = getStoreProducts(data, 1)[0];

  // Ativa promoção
  updateStoreProduct(data, merchantUser, product.id, {
    name: product.name,
    price: 100,
    sale: 79.9,
  });
  assert.equal(product.sale, 79.9);

  // Desativa promoção (sale: 0)
  updateStoreProduct(data, merchantUser, product.id, {
    name: product.name,
    price: 100,
    sale: 0,
  });
  assert.equal(product.sale, 0);
});

test("API de avaliações lista somente pelo endpoint autenticado do consumidor", async () => {
  const calls = [];
  const reviews = [{ id: "review-1", nota: 5 }];
  const request = async (...args) => {
    calls.push(args);
    return reviews;
  };

  assert.deepEqual(await listConsumerReviews(request), reviews);
  assert.deepEqual(calls, [["/consumidor/avaliacoes"]]);
});

test("API lista e normaliza avaliações da loja selecionada", async () => {
  const storeId = "55c27b92-8108-4fb2-9ad0-28fc2441548c";
  const calls = [];
  const reviews = await listStoreReviews(storeId, async (...args) => {
    calls.push(args);
    return [{
      id: "review-1",
      loja_id: storeId,
      nota: 5,
      comentario: "Excelente",
      consumidor_nome: "Ana",
      criado_em: "2026-11-09T12:00:00Z",
      foto_url: "",
      fotos: [{ id: "photo-1", url: "https://cdn.invalid/photo.jpg" }],
    }];
  });

  assert.deepEqual(calls, [[`/consumidor/avaliacoes/loja/${storeId}`]]);
  assert.deepEqual(reviews[0], {
    id: "review-1",
    store: storeId,
    name: "Ana",
    rating: 5,
    comment: "Excelente",
    photo: "",
    photos: [{ id: "photo-1", url: "https://cdn.invalid/photo.jpg" }],
    date: "2026-11-09T12:00:00Z",
  });
});

test("normalização da avaliação pública preserva o formato demo", () => {
  const review = normalizeStoreReview({
    id: 1,
    store: 2,
    name: "Maria",
    rating: 4,
    comment: "Boa loja",
    photo: "/foto.jpg",
    date: "2026-11-09",
  });
  assert.equal(review.store, 2);
  assert.equal(review.name, "Maria");
  assert.deepEqual(review.photos, [{ id: "legacy-1", url: "/foto.jpg" }]);
});

test("API cria avaliação sem enviar usuário ou pontuação no payload", async () => {
  const calls = [];
  const request = async (...args) => {
    calls.push(args);
    return { id: "review-1" };
  };

  await createConsumerReview(
    {
      intencao_id: "65c27b92-8108-4fb2-9ad0-28fc2441548c",
      nota: 5,
      comentario: "Ótimo atendimento",
      usuario_id: "outro-usuario",
      quantidade: 999,
      pontos: 999,
    },
    request,
  );

  assert.equal(calls[0][0], "/consumidor/avaliacoes");
  assert.equal(calls[0][1].method, "POST");
  assert.deepEqual(JSON.parse(calls[0][1].body), {
    intencao_id: "65c27b92-8108-4fb2-9ad0-28fc2441548c",
    nota: 5,
    comentario: "Ótimo atendimento",
  });
});

test("API cria avaliação com até 3 fotos no mesmo FormData", async () => {
  const calls = [];
  const photos = [new Blob(["a"], { type: "image/jpeg" }), new Blob(["b"], { type: "image/png" })];
  Object.defineProperty(photos[0], "name", { value: "a.jpg" });
  Object.defineProperty(photos[1], "name", { value: "b.png" });
  await createConsumerReview(
    { intencao_id: "intencao", nota: 5, comentario: "Ótima", photos },
    async (...args) => { calls.push(args); return { id: "review" }; },
  );
  assert.equal(calls[0][0], "/consumidor/avaliacoes/com-fotos");
  assert.ok(calls[0][1].body instanceof FormData);
  assert.equal(calls[0][1].body.getAll("arquivos").length, 2);
});

test("API atualiza somente nota e comentário e remove pelo id", async () => {
  const calls = [];
  const request = async (...args) => {
    calls.push(args);
    return args[1]?.method === "DELETE" ? null : { id: "review-1", nota: 4 };
  };

  await updateConsumerReview(
    "review-1",
    { nota: 4, comentario: "Atualizada", usuario_id: "ignorado" },
    request,
  );
  await deleteConsumerReview("review-1", request);

  assert.equal(calls[0][0], "/consumidor/avaliacoes/review-1");
  assert.equal(calls[0][1].method, "PATCH");
  assert.deepEqual(JSON.parse(calls[0][1].body), {
    nota: 4,
    comentario: "Atualizada",
  });
  assert.deepEqual(calls[1], [
    "/consumidor/avaliacoes/review-1",
    { method: "DELETE" },
  ]);
});

test("erros da API de avaliações são propagados para tratamento da tela", async () => {
  const request = async () => {
    throw new Error("Falha ao carregar avaliações");
  };

  await assert.rejects(
    listConsumerReviews(request),
    /Falha ao carregar avaliações/,
  );
});

test("fotos usa fotos[] da API e mantém fallback dos mocks legados", () => {
  assert.deepEqual(
    getReviewPhotos({
      id: "real",
      foto_url: "https://legacy.invalid/foto.jpg",
      fotos: [
        { id: "photo-1", url: "https://cdn.invalid/1.jpg" },
        { id: "sem-url" },
      ],
    }),
    [{ id: "photo-1", url: "https://cdn.invalid/1.jpg" }],
  );
  assert.deepEqual(
    getReviewPhotos({ id: 101, photo: "/images/review.jpg" }),
    [{ id: "legacy-101", url: "/images/review.jpg" }],
  );
  assert.deepEqual(getReviewPhotos({ id: "empty", fotos: [] }), []);
});

test("somente UUID de loja é compatível com a API real de avaliações", () => {
  assert.equal(
    isBackendStoreId("55c27b92-8108-4fb2-9ad0-28fc2441548c"),
    true,
  );
  assert.equal(isBackendStoreId(1), false);
  assert.equal(isBackendStoreId("loja-1"), false);
  assert.equal(isBackendStoreId(null), false);
});

test("upload de foto usa POST com FormData e sem Content-Type manual", async () => {
  const calls = [];
  const file = new Blob(["jpeg"], { type: "image/jpeg" });
  const returnedPhoto = { id: "photo-1", url: "https://cdn.invalid/1.jpg" };
  const request = async (...args) => {
    calls.push(args);
    return returnedPhoto;
  };

  assert.deepEqual(
    await uploadConsumerReviewPhoto("review-1", file, request),
    returnedPhoto,
  );
  assert.equal(calls[0][0], "/consumidor/avaliacoes/review-1/fotos");
  assert.equal(calls[0][1].method, "POST");
  assert.ok(calls[0][1].body instanceof FormData);
  assert.equal(calls[0][1].body.get("arquivo").type, file.type);
  assert.equal(calls[0][1].body.get("arquivo").size, file.size);
  assert.equal(calls[0][1].body.has("file"), false);
  assert.equal(calls[0][1].headers, undefined);
});

test("remoção de foto usa o DELETE da avaliação e foto corretas", async () => {
  const calls = [];
  const request = async (...args) => {
    calls.push(args);
    return null;
  };

  await deleteConsumerReviewPhoto("review-1", "photo-1", request);
  assert.deepEqual(calls, [[
    "/consumidor/avaliacoes/review-1/fotos/photo-1",
    { method: "DELETE" },
  ]]);
});

test("foto maior que 5 MB é rejeitada antes da API", async () => {
  let requested = false;
  const file = { type: "image/jpeg", size: MAX_REVIEW_PHOTO_SIZE + 1 };

  await assert.rejects(
    uploadConsumerReviewPhoto("review-1", file, async () => {
      requested = true;
    }),
    /máximo 5 MB/,
  );
  assert.equal(requested, false);
});

test("MIME inválido é rejeitado antes da API", async () => {
  let requested = false;
  const file = { type: "application/pdf", size: 100 };

  await assert.rejects(
    uploadConsumerReviewPhoto("review-1", file, async () => {
      requested = true;
    }),
    /JPEG, PNG ou WebP/,
  );
  assert.equal(requested, false);
});

test("extensão inválida é rejeitada", () => {
  assert.throws(
    () => validateConsumerReviewPhoto({ name: "foto.exe", type: "image/png", size: 100 }),
    /extensão/,
  );
});

for (const mime of ["image/jpeg", "image/png", "image/webp"]) {
  test(`${mime} válido pode ser enviado`, async () => {
    let requested = false;
    const file = new Blob(["image"], { type: mime });

    await uploadConsumerReviewPhoto("review-1", file, async () => {
      requested = true;
      return { id: mime, url: `https://cdn.invalid/${mime}` };
    });
    assert.equal(requested, true);
  });
}

test("limite de 3 fotos é validado antes do upload", () => {
  const file = { type: "image/png", size: 100 };
  assert.throws(
    () => validateConsumerReviewPhoto(file, 3),
    /no máximo 3 fotos/,
  );
});

test("foto só aparece no estado depois que o upload tem sucesso", async () => {
  const initial = [{ id: "review-1", fotos: [] }];
  const photo = { id: "photo-1", url: "https://cdn.invalid/1.jpg" };
  const saved = await uploadConsumerReviewPhoto(
    "review-1",
    new Blob(["image"], { type: "image/png" }),
    async () => photo,
  );
  const updated = appendReviewPhoto(initial, "review-1", saved);

  assert.deepEqual(initial[0].fotos, []);
  assert.deepEqual(updated[0].fotos, [photo]);
});

test("erro no upload não adiciona foto ao estado", async () => {
  const initial = [{ id: "review-1", fotos: [] }];

  await assert.rejects(
    uploadConsumerReviewPhoto(
      "review-1",
      new Blob(["image"], { type: "image/png" }),
      async () => {
        throw new Error("Falha de rede");
      },
    ),
    /Falha de rede/,
  );
  assert.deepEqual(initial[0].fotos, []);
});

test("remoção altera o estado apenas depois do sucesso da API", async () => {
  const initial = [{
    id: "review-1",
    fotos: [
      { id: "photo-1", url: "https://cdn.invalid/1.jpg" },
      { id: "photo-2", url: "https://cdn.invalid/2.jpg" },
    ],
  }];

  await deleteConsumerReviewPhoto("review-1", "photo-1", async () => null);
  const updated = removeReviewPhoto(initial, "review-1", "photo-1");
  assert.deepEqual(initial[0].fotos.map((photo) => photo.id), ["photo-1", "photo-2"]);
  assert.deepEqual(updated[0].fotos.map((photo) => photo.id), ["photo-2"]);
});

test("erro na remoção mantém todas as fotos", async () => {
  const initial = [{
    id: "review-1",
    fotos: [{ id: "photo-1", url: "https://cdn.invalid/1.jpg" }],
  }];

  await assert.rejects(
    deleteConsumerReviewPhoto("review-1", "photo-1", async () => {
      throw new Error("Falha de rede");
    }),
    /Falha de rede/,
  );
  assert.equal(initial[0].fotos.length, 1);
});

test("todas as fotos retornadas em fotos[] ficam disponíveis para renderização", () => {
  const photos = getReviewPhotos({
    id: "review-1",
    fotos: [
      { id: "photo-1", url: "https://cdn.invalid/1.jpg" },
      { id: "photo-2", url: "https://cdn.invalid/2.jpg" },
      { id: "photo-3", url: "https://cdn.invalid/3.webp" },
    ],
  });

  assert.equal(photos.length, 3);
  assert.deepEqual(photos.map((photo) => photo.id), [
    "photo-1",
    "photo-2",
    "photo-3",
  ]);
});

test("getConsumerPoints consulta somente GET /consumidor/pontos", async () => {
  const calls = [];
  const response = {
    saldo_total: 26,
    saldos_por_loja: [{ loja_id: "store-uuid", saldo: 6 }],
    historico: [],
  };
  const request = async (...args) => {
    calls.push(args);
    return response;
  };

  assert.equal(await getConsumerPoints(request), response);
  assert.deepEqual(calls, [["/consumidor/pontos"]]);
});

test("dados reais de pontos são preservados sem recálculo no frontend", () => {
  const response = {
    saldo_total: 26,
    saldos_por_loja: [{ loja_id: "store-uuid", saldo: 6 }],
    historico: [
      {
        id: "credit-1",
        loja_id: "store-uuid",
        tipo: "credito",
        quantidade: 100,
        descricao: "Crédito",
        criado_em: "2026-10-17T15:00:00Z",
      },
      {
        id: "redeem-1",
        loja_id: "store-uuid",
        tipo: "resgate",
        quantidade: 40,
        descricao: "Resgate",
        criado_em: "2026-10-16T15:00:00Z",
      },
    ],
  };

  const selected = getConsumerPointsViewData({
    useRealApi: true,
    realPoints: response,
    data: { pontos_transacoes: [] },
    userId: "consumer",
  });

  assert.equal(selected, response);
  assert.equal(selected.saldo_total, 26);
  assert.deepEqual(selected.saldos_por_loja, response.saldos_por_loja);
  assert.deepEqual(selected.historico, response.historico);
  assert.deepEqual(selected.historico.map((item) => item.tipo), [
    "credito",
    "resgate",
  ]);
});

test("resposta real vazia mantém saldo zero e listas vazias", () => {
  const response = {
    saldo_total: 0,
    saldos_por_loja: [],
    historico: [],
  };

  assert.equal(
    getConsumerPointsViewData({ useRealApi: true, realPoints: response }),
    response,
  );
});

test("erro da API de pontos é propagado e não convertido em saldo zero", async () => {
  await assert.rejects(
    getConsumerPoints(async () => {
      throw new Error("Falha ao consultar pontos");
    }),
    /Falha ao consultar pontos/,
  );
});

test("modo demo mantém cálculo local de saldo, lojas e histórico", () => {
  const data = fresh();
  const result = buildDemoConsumerPoints(data, "consumer");

  assert.equal(result.saldo_total, 150);
  assert.deepEqual(result.saldos_por_loja, [
    { loja_id: "1", saldo: 100 },
    { loja_id: "2", saldo: 50 },
  ]);
  assert.equal(result.historico.length, 4);
  assert.deepEqual(result.historico.map((item) => item.id), [
    "pt-4",
    "pt-3",
    "pt-2",
    "pt-1",
  ]);
});

test("modo demo não realiza chamada à API de pontos", async () => {
  let requested = false;
  const result = await loadConsumerPoints(false, async () => {
    requested = true;
    return {};
  });

  assert.equal(result, null);
  assert.equal(requested, false);
});

test("atualização real do perfil usa PATCH /consumidor/perfil", async () => {
  const calls = [];
  const response = {
    id: "consumer-id",
    role: "consumidor",
    nome_completo: "Nome Atualizado",
  };
  const request = async (...args) => {
    calls.push(args);
    return response;
  };

  assert.equal(
    await updateConsumerProfile({ nome_completo: "Nome Atualizado" }, request),
    response,
  );
  assert.equal(calls[0][0], "/consumidor/perfil");
  assert.equal(calls[0][1].method, "PATCH");
});

test("atualização real envia somente nome_completo e nunca usuario_id", async () => {
  let payload;
  await updateConsumerProfile(
    {
      nome_completo: "Nome Permitido",
      email: "nao-enviar@example.com",
      usuario_id: "nao-enviar",
      role: "admin",
    },
    async (_endpoint, options) => {
      payload = JSON.parse(options.body);
      return { nome_completo: "Nome Permitido" };
    },
  );

  assert.deepEqual(payload, { nome_completo: "Nome Permitido" });
  assert.equal("usuario_id" in payload, false);
});

test("sucesso da API atualiza o usuário com a resposta do backend", async () => {
  const user = {
    id: "consumer-id",
    name: "Nome Enviado",
    email: "consumer@example.com",
    role: "consumidor",
  };
  const backendProfile = {
    id: "consumer-id",
    role: "consumidor",
    nome_completo: "Nome Normalizado pelo Backend",
  };

  const result = await saveConsumerProfile({
    useRealApi: true,
    user,
    request: async () => backendProfile,
  });

  assert.equal(result.backendProfile, backendProfile);
  assert.equal(result.user.name, "Nome Normalizado pelo Backend");
  assert.equal(result.user.email, user.email);
});

test("erro da API de perfil é propagado sem produzir sucesso local", async () => {
  await assert.rejects(
    saveConsumerProfile({
      useRealApi: true,
      user: { name: "Novo nome" },
      request: async () => {
        throw new Error("Perfil rejeitado pela API");
      },
    }),
    /Perfil rejeitado pela API/,
  );
});

test("modo demo preserva atualização local sem chamar a API de perfil", async () => {
  let requested = false;
  const user = {
    id: "consumer",
    name: "Nome Demo Atualizado",
    email: "consumer@example.com",
    role: "consumidor",
  };

  const result = await saveConsumerProfile({
    useRealApi: false,
    user,
    request: async () => {
      requested = true;
      return {};
    },
  });

  assert.equal(requested, false);
  assert.equal(result.user, user);
  assert.equal(result.backendProfile, null);
});



