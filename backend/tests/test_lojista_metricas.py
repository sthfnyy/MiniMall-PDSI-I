import unittest
import uuid
from datetime import UTC, datetime
from decimal import Decimal
from types import SimpleNamespace

from fastapi.testclient import TestClient
from sqlalchemy.exc import SQLAlchemyError

from backend.auth import get_current_profile, get_lojista_loja
from backend.config.database import get_db
from backend.main import app
from backend.models import StatusIntencaoCompra, StatusLoja, UserRole


class FakeResult:
    def __init__(self, scalar=None, one=None, rows=None):
        self._scalar = scalar
        self._one = one
        self._rows = list(rows or [])

    def scalar_one(self):
        return self._scalar

    def one(self):
        return self._one

    def all(self):
        return self._rows


class FakeSession:
    def __init__(self, results=None, fail: bool = False):
        self.results = list(results or [])
        self.fail = fail
        self.statements = []

    async def execute(self, statement):
        self.statements.append(statement)
        if self.fail:
            raise SQLAlchemyError("erro simulado")
        return self.results.pop(0)


def criar_loja():
    instante = datetime(2026, 11, 1, 12, 0, tzinfo=UTC)
    return SimpleNamespace(
        id=uuid.uuid4(),
        lojista_id=uuid.uuid4(),
        nome_loja="Flor de Lis",
        status=StatusLoja.aprovada,
        criado_em=instante,
        atualizado_em=instante,
    )


class LojistaMetricasTestCase(unittest.TestCase):
    def setUp(self):
        app.dependency_overrides.clear()
        self.client = TestClient(app)

    def tearDown(self):
        app.dependency_overrides.clear()
        self.client.close()

    def autenticar(self, session, loja=None):
        loja = loja or criar_loja()

        async def override_loja():
            return loja

        async def override_db():
            yield session

        app.dependency_overrides[get_lojista_loja] = override_loja
        app.dependency_overrides[get_db] = override_db
        return loja

    def test_retorna_metricas_consolidadas_da_loja(self):
        prod_id = uuid.uuid4()
        session = FakeSession(
            results=[
                FakeResult(one=(10, 8)),  # total_produtos, produtos_ativos
                FakeResult(scalar=42),  # visualizacoes_loja
                FakeResult(scalar=108),  # visualizacoes_produtos
                FakeResult(scalar=75),  # visualizacoes_30_dias
                FakeResult(
                    rows=[
                        (StatusIntencaoCompra.contato_realizado, 4),
                        (StatusIntencaoCompra.compra_confirmada, 5),
                        (StatusIntencaoCompra.compra_nao_reconhecida, 1),
                    ]
                ),
                FakeResult(one=(6, Decimal("4.6667"))),  # avaliacoes_total, nota_media
                FakeResult(
                    rows=[
                        (
                            prod_id,
                            "Vestido Linho",
                            35,
                            Decimal("149.90"),
                            Decimal("119.90"),
                            "https://example.com/vestido.jpg",
                        )
                    ]
                ),
            ]
        )
        self.autenticar(session)

        response = self.client.get("/lojista/metricas")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["total_produtos"], 10)
        self.assertEqual(body["produtos_ativos"], 8)
        self.assertEqual(body["visualizacoes_loja"], 42)
        self.assertEqual(body["visualizacoes_produtos"], 108)
        self.assertEqual(body["visualizacoes_total"], 150)
        self.assertEqual(body["visualizacoes_30_dias"], 75)
        self.assertEqual(body["intencoes_total"], 10)
        self.assertEqual(body["intencoes_pendentes"], 4)
        self.assertEqual(body["intencoes_confirmadas"], 5)
        self.assertEqual(body["intencoes_nao_reconhecidas"], 1)
        self.assertEqual(body["taxa_conversao"], 50.0)
        self.assertEqual(body["avaliacoes_total"], 6)
        self.assertEqual(body["nota_media"], 4.7)
        self.assertEqual(len(body["produtos_mais_visualizados"]), 1)
        self.assertEqual(body["produtos_mais_visualizados"][0]["produto_id"], str(prod_id))
        self.assertEqual(body["produtos_mais_visualizados"][0]["visualizacoes"], 35)

    def test_retorna_zeros_quando_loja_sem_movimentacao(self):
        session = FakeSession(
            results=[
                FakeResult(one=(0, 0)),
                FakeResult(scalar=0),
                FakeResult(scalar=0),
                FakeResult(scalar=0),
                FakeResult(rows=[]),
                FakeResult(one=(0, None)),
                FakeResult(rows=[]),
            ]
        )
        self.autenticar(session)

        response = self.client.get("/lojista/metricas")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["visualizacoes_total"], 0)
        self.assertEqual(body["taxa_conversao"], 0.0)
        self.assertEqual(body["nota_media"], 0.0)
        self.assertEqual(body["produtos_mais_visualizados"], [])

    def test_erro_de_banco_retorna_500(self):
        session = FakeSession(fail=True)
        self.autenticar(session)

        response = self.client.get("/lojista/metricas")

        self.assertEqual(response.status_code, 500)

    def test_consumidor_nao_pode_acessar_metricas(self):
        async def override_profile():
            return SimpleNamespace(id=uuid.uuid4(), role=UserRole.consumidor)

        app.dependency_overrides[get_current_profile] = override_profile

        response = self.client.get("/lojista/metricas")

        self.assertEqual(response.status_code, 403)

    def test_lojista_consulta_catalogo_real(self):
        class EmptyScalars:
            def all(self):
                return []

        class EmptyResult:
            def scalars(self):
                return EmptyScalars()

        class CatalogSession:
            async def execute(self, _stmt):
                return EmptyResult()

        async def override_profile():
            return SimpleNamespace(id=uuid.uuid4(), role=UserRole.lojista)

        async def override_db():
            yield CatalogSession()

        app.dependency_overrides[get_current_profile] = override_profile
        app.dependency_overrides[get_db] = override_db

        response = self.client.get("/lojista/catalogo")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"lojas": [], "produtos": [], "categorias": []})


if __name__ == "__main__":
    unittest.main()
