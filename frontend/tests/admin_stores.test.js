import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  approveAdminStore,
  getAdminStoreDetail,
  getAdminStores,
  rejectAdminStore,
} from "../services/admin.js";

test("admin lista lojas e aplica filtro de status", async () => {
  const calls = [];
  const request = async (...args) => {
    calls.push(args);
    return [];
  };

  await getAdminStores("pendente", request);
  await getAdminStores("", request);

  assert.deepEqual(calls, [
    ["/admin/lojas?status_filtro=pendente"],
    ["/admin/lojas"],
  ]);
});

test("admin consulta detalhe e catálogo real da loja", async () => {
  const response = { id: "store-1", produtos: [{ id: "product-1" }] };
  const calls = [];
  const result = await getAdminStoreDetail("store-1", async (...args) => {
    calls.push(args);
    return response;
  });

  assert.equal(result, response);
  assert.deepEqual(calls, [["/admin/lojas/store-1"]]);
});

test("decisões usam somente os endpoints administrativos existentes", async () => {
  const calls = [];
  const request = async (...args) => {
    calls.push(args);
    return { id: "store-1", status: calls.length === 1 ? "aprovada" : "rejeitada" };
  };

  await approveAdminStore("store-1", request);
  await rejectAdminStore("store-1", "Documentação incompleta", request);

  assert.deepEqual(calls[0], [
    "/admin/lojas/store-1/aprovar",
    { method: "PATCH" },
  ]);
  assert.deepEqual(calls[1], [
    "/admin/lojas/store-1/rejeitar",
    {
      method: "PATCH",
      body: JSON.stringify({ motivo_rejeicao: "Documentação incompleta" }),
    },
  ]);
});

test("tela cobre carregamento, erro, catálogo vazio e decisão em andamento", () => {
  const source = readFileSync(new URL("../views/admin/Stores.jsx", import.meta.url), "utf8");

  assert.match(source, /Carregando lojas/);
  assert.match(source, /detailError/);
  assert.match(source, /ainda não possui produtos/);
  assert.match(source, /Processando/);
  assert.match(source, /selected\.status === "pendente"/);
  assert.match(source, /product\.variacoes/);
  assert.match(source, /Sem variações/);
});

test("moderação antiga não permite decidir sem abrir a análise", () => {
  const source = readFileSync(new URL("../views/admin/Moderation.jsx", import.meta.url), "utf8");
  const renderedStoreSection = source.slice(
    source.indexOf("{/* MODERAÇÃO DE LOJAS */}"),
    source.indexOf("{/* MODERAÇÃO DE AVALIAÇÕES */}"),
  );

  assert.doesNotMatch(renderedStoreSection, />Aprovar</);
  assert.doesNotMatch(renderedStoreSection, />Rejeitar</);
  assert.match(renderedStoreSection, /aba Lojas/);
});
