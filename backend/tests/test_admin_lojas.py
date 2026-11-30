import unittest
import uuid
from datetime import UTC, datetime
from decimal import Decimal
from types import SimpleNamespace

from fastapi.testclient import TestClient

from backend.auth import get_current_profile
from backend.config.database import get_db
from backend.main import app
from backend.models import StatusLoja, UserRole


NOW = datetime(2026, 11, 30, 12, tzinfo=UTC)


class FakeResult:
    def __init__(self, scalar=None, scalars=()):
        self.scalar = scalar
        self._scalars = list(scalars)

    def scalar_one_or_none(self):
        return self.scalar

    def scalars(self):
        return SimpleNamespace(all=lambda: self._scalars)


class FakeSession:
    def __init__(self, results=()):
        self.results = list(results)
        self.statements = []
        self.committed = False

    async def execute(self, statement):
        self.statements.append(statement)
        if not self.results:
            raise AssertionError("Resultado falso não configurado")
        return self.results.pop(0)

    async def commit(self):
        self.committed = True

    async def refresh(self, _item):
        return None


def profile(role=UserRole.admin):
    return SimpleNamespace(id=uuid.uuid4(), role=role, nome_completo="Administrador")


def store(state=StatusLoja.pendente):
    return SimpleNamespace(
        id=uuid.uuid4(),
        lojista_id=uuid.uuid4(),
        nome_loja="Loja Teste",
        descricao="Descrição comercial",
        endereco_logradouro="Rua Principal",
        endereco_numero="10",
        endereco_bairro="Centro",
        endereco_cidade="Picos",
        endereco_uf="PI",
        endereco_cep="64600-000",
        latitude=None,
        longitude=None,
        horario_funcionamento={"segunda": "08:00-18:00"},
        whatsapp="5589999999999",
        instagram="@lojateste",
        facebook=None,
        logo_url="https://example.com/logo.png",
        status=state,
        motivo_rejeicao=None,
        aprovado_por=None,
        aprovado_em=None,
        criado_em=NOW,
        atualizado_em=NOW,
    )


def product(loja_id, categoria_id, title="Camisa"):
    return SimpleNamespace(
        id=uuid.uuid4(),
        loja_id=loja_id,
        categoria_id=categoria_id,
        titulo=title,
        descricao="Produto real",
        preco_base=Decimal("100.00"),
        preco_promocional=Decimal("79.90"),
        foto_principal_url="https://example.com/produto.png",
        ativo=True,
    )


class AdminLojasTestCase(unittest.TestCase):
    def setUp(self):
        app.dependency_overrides.clear()
        self.client = TestClient(app)

    def tearDown(self):
        app.dependency_overrides.clear()
        self.client.close()

    def authenticate(self, current_profile, session):
        async def override_profile():
            return current_profile

        async def override_db():
            yield session

        app.dependency_overrides[get_current_profile] = override_profile
        app.dependency_overrides[get_db] = override_db

    def test_sem_jwt_retorna_401(self):
        sid = uuid.uuid4()
        for method, path, body in (
            ("get", "/admin/lojas", None),
            ("get", f"/admin/lojas/{sid}", None),
            ("patch", f"/admin/lojas/{sid}/aprovar", None),
            ("patch", f"/admin/lojas/{sid}/rejeitar", {"motivo_rejeicao": "Dados insuficientes"}),
        ):
            with self.subTest(path=path):
                response = getattr(self.client, method)(path, json=body) if body else getattr(self.client, method)(path)
                self.assertEqual(response.status_code, 401)

    def test_consumidor_e_lojista_recebem_403(self):
        sid = uuid.uuid4()
        for role in (UserRole.consumidor, UserRole.lojista):
            session = FakeSession()
            self.authenticate(profile(role), session)
            self.assertEqual(self.client.get("/admin/lojas").status_code, 403)
            self.assertEqual(self.client.get(f"/admin/lojas/{sid}").status_code, 403)
            self.assertEqual(session.statements, [])

    def test_admin_lista_lojas_com_filtro(self):
        loja = store()
        session = FakeSession([FakeResult(scalars=[loja])])
        self.authenticate(profile(), session)

        response = self.client.get("/admin/lojas?status_filtro=pendente")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()[0]["nome_loja"], "Loja Teste")
        self.assertIn("lojas.status =", str(session.statements[0]))

    def test_admin_visualiza_detalhe_catalogo_e_apenas_produtos_da_loja(self):
        loja = store()
        owner = SimpleNamespace(id=loja.lojista_id, nome_completo="Maria Lojista", telefone="89999999999")
        categoria_id = uuid.uuid4()
        produto = product(loja.id, categoria_id)
        categoria = SimpleNamespace(id=categoria_id, nome="Vestuário")
        foto = SimpleNamespace(id=uuid.uuid4(), produto_id=produto.id, url="https://example.com/extra.png", ordem=0, criado_em=NOW)
        variacao = SimpleNamespace(id=uuid.uuid4(), produto_id=produto.id, tamanho="M", cor=None, preco=None, sku=None, ativo=True)
        session = FakeSession([
            FakeResult(scalar=loja),
            FakeResult(scalar=owner),
            FakeResult(scalars=[produto]),
            FakeResult(scalars=[categoria]),
            FakeResult(scalars=[foto]),
            FakeResult(scalars=[variacao]),
        ])
        self.authenticate(profile(), session)

        response = self.client.get(f"/admin/lojas/{loja.id}")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["lojista"], {"id": str(owner.id), "nome_completo": "Maria Lojista", "telefone": "89999999999"})
        self.assertEqual(body["quantidade_produtos"], 1)
        self.assertEqual(body["produtos"][0]["categoria"], "Vestuário")
        self.assertEqual(body["produtos"][0]["variacoes"][0]["tamanho"], "M")
        self.assertIn("produtos.loja_id =", str(session.statements[2]))
        self.assertNotIn("email", body["lojista"])

    def test_detalhe_de_loja_sem_produtos(self):
        loja = store()
        owner = SimpleNamespace(id=loja.lojista_id, nome_completo="Maria", telefone=None)
        session = FakeSession([
            FakeResult(scalar=loja),
            FakeResult(scalar=owner),
            FakeResult(scalars=[]),
        ])
        self.authenticate(profile(), session)

        response = self.client.get(f"/admin/lojas/{loja.id}")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["produtos"], [])
        self.assertEqual(response.json()["quantidade_produtos"], 0)

    def test_loja_inexistente_retorna_404(self):
        session = FakeSession([FakeResult(scalar=None)])
        self.authenticate(profile(), session)
        self.assertEqual(self.client.get(f"/admin/lojas/{uuid.uuid4()}").status_code, 404)

    def test_admin_aprova_loja_pendente(self):
        loja = store()
        admin = profile()
        session = FakeSession([FakeResult(scalar=loja)])
        self.authenticate(admin, session)

        response = self.client.patch(f"/admin/lojas/{loja.id}/aprovar")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "aprovada")
        self.assertEqual(loja.aprovado_por, admin.id)
        self.assertTrue(session.committed)
        self.assertIn("FOR UPDATE", str(session.statements[0]))

    def test_admin_rejeita_com_motivo_normalizado(self):
        loja = store()
        session = FakeSession([FakeResult(scalar=loja)])
        self.authenticate(profile(), session)

        response = self.client.patch(
            f"/admin/lojas/{loja.id}/rejeitar",
            json={"motivo_rejeicao": "  Documentação incompleta  "},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(loja.status, StatusLoja.rejeitada)
        self.assertEqual(loja.motivo_rejeicao, "Documentação incompleta")

    def test_rejeicao_invalida_retorna_422(self):
        self.authenticate(profile(), FakeSession())
        response = self.client.patch(
            f"/admin/lojas/{uuid.uuid4()}/rejeitar",
            json={"motivo_rejeicao": "  "},
        )
        self.assertEqual(response.status_code, 422)

    def test_decisao_concorrente_ou_repetida_retorna_409(self):
        loja = store(StatusLoja.aprovada)
        session = FakeSession([FakeResult(scalar=loja)])
        self.authenticate(profile(), session)

        response = self.client.patch(f"/admin/lojas/{loja.id}/aprovar")

        self.assertEqual(response.status_code, 409)
        self.assertFalse(session.committed)


if __name__ == "__main__":
    unittest.main()
