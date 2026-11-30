import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .models import (
    StatusIntencaoCompra,
    StatusContestacaoCompra,
    StatusLoja,
    TipoTransacaoPontos,
    UserRole,
)


class LojaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    lojista_id: uuid.UUID
    nome_loja: str
    endereco_cidade: str
    endereco_uf: str
    whatsapp: str
    logo_url: str | None
    status: StatusLoja
    motivo_rejeicao: str | None
    criado_em: datetime


class RejeitarLojaIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    motivo_rejeicao: str

    @field_validator("motivo_rejeicao")
    @classmethod
    def validar_motivo(cls, value: str) -> str:
        value = value.strip()
        if not 3 <= len(value) <= 1000:
            raise ValueError("O motivo deve ter entre 3 e 1000 caracteres")
        return value


class AdminLojistaResumoOut(BaseModel):
    id: uuid.UUID
    nome_completo: str
    telefone: str | None = None


class AdminLojaProdutoOut(BaseModel):
    id: uuid.UUID
    titulo: str
    descricao: str | None = None
    preco_base: Decimal
    preco_promocional: Decimal | None = None
    categoria: str
    foto_principal_url: str | None = None
    ativo: bool
    fotos: list["ProdutoFotoOut"] = Field(default_factory=list)
    variacoes: list["VariacaoProdutoOut"] = Field(default_factory=list)


class AdminLojaDetalheOut(BaseModel):
    id: uuid.UUID
    nome_loja: str
    descricao: str | None = None
    endereco_logradouro: str | None = None
    endereco_numero: str | None = None
    endereco_bairro: str | None = None
    endereco_cidade: str
    endereco_uf: str
    endereco_cep: str | None = None
    horario_funcionamento: dict | None = None
    whatsapp: str
    instagram: str | None = None
    facebook: str | None = None
    logo_url: str | None = None
    categoria_id: uuid.UUID | None = None
    categoria_nome: str | None = None
    status: StatusLoja
    motivo_rejeicao: str | None = None
    aprovado_por: uuid.UUID | None = None
    aprovado_em: datetime | None = None
    criado_em: datetime
    atualizado_em: datetime
    lojista: AdminLojistaResumoOut
    produtos: list[AdminLojaProdutoOut] = Field(default_factory=list)
    quantidade_produtos: int = 0


class UsuarioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    role: UserRole
    nome_completo: str
    telefone: str | None
    criado_em: datetime


class ConsumerProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    role: UserRole
    nome_completo: str
    telefone: str | None
    avatar_url: str | None
    criado_em: datetime
    atualizado_em: datetime


class ConsumerProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    nome_completo: str | None = None
    telefone: str | None = None
    avatar_url: str | None = None

    @field_validator("nome_completo")
    @classmethod
    def validar_nome_completo(cls, value: str | None) -> str:
        if value is None or not value.strip():
            raise ValueError("nome_completo não pode ser vazio")
        return value.strip()


class FavoritoCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    produto_id: uuid.UUID


class ProdutoFavoritoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    loja_id: uuid.UUID
    categoria_id: uuid.UUID
    titulo: str
    descricao: str | None
    preco_base: Decimal
    foto_principal_url: str | None
    ativo: bool
    criado_em: datetime
    atualizado_em: datetime


class FavoritoOut(BaseModel):
    criado_em: datetime
    produto: ProdutoFavoritoOut


class ConsumerIntencaoCompraCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    produto_id: uuid.UUID
    loja_id: uuid.UUID


class ConsumerIntencaoCompraOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    codigo: str
    produto_id: uuid.UUID
    loja_id: uuid.UUID
    status: StatusIntencaoCompra
    criado_em: datetime


class ConsumerIntencaoProdutoOut(BaseModel):
    id: uuid.UUID
    titulo: str


class ConsumerIntencaoLojaOut(BaseModel):
    id: uuid.UUID
    nome: str


class ConsumerIntencaoContestacaoResumoOut(BaseModel):
    id: uuid.UUID
    status: StatusContestacaoCompra


class ConsumerIntencaoListaOut(BaseModel):
    id: uuid.UUID
    codigo: str
    produto: ConsumerIntencaoProdutoOut
    loja: ConsumerIntencaoLojaOut
    status: StatusIntencaoCompra
    criado_em: datetime
    decidido_em: datetime | None
    contestacao: ConsumerIntencaoContestacaoResumoOut | None
    avaliacao_id: uuid.UUID | None = None


class ConsumerContestacaoEvidenciaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    nome_arquivo: str
    tipo_mime: str
    tamanho_bytes: int
    criado_em: datetime


class ConsumerContestacaoOut(BaseModel):
    id: uuid.UUID
    intencao_id: uuid.UUID
    motivo: str
    status: StatusContestacaoCompra
    criado_em: datetime
    evidencias: list[ConsumerContestacaoEvidenciaOut]


class AdminPessoaResumoOut(BaseModel):
    id: uuid.UUID
    nome: str


class AdminContestacaoListaOut(BaseModel):
    id: uuid.UUID
    codigo: str
    consumidor_nome: str
    loja_nome: str
    produto_nome: str
    status: StatusContestacaoCompra
    criado_em: datetime
    decidido_em: datetime | None


class AdminContestacaoIntencaoOut(BaseModel):
    id: uuid.UUID
    codigo: str
    status: StatusIntencaoCompra
    criado_em: datetime
    decidido_em: datetime | None
    decidido_por: AdminPessoaResumoOut | None


class AdminContestacaoProdutoOut(BaseModel):
    id: uuid.UUID
    titulo: str


class AdminContestacaoEvidenciaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    nome_arquivo: str
    tipo_mime: str
    tamanho_bytes: int
    criado_em: datetime


class AdminContestacaoDetalheOut(BaseModel):
    id: uuid.UUID
    status: StatusContestacaoCompra
    motivo: str
    criado_em: datetime
    decidido_em: datetime | None
    decidido_por: AdminPessoaResumoOut | None
    observacao_admin: str | None
    intencao: AdminContestacaoIntencaoOut
    produto: AdminContestacaoProdutoOut
    loja: AdminPessoaResumoOut
    consumidor: AdminPessoaResumoOut
    evidencias: list[AdminContestacaoEvidenciaOut]


class AdminContestacaoDecisaoIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["aprovada", "reprovada"]
    observacao_admin: str | None = None

    @field_validator("observacao_admin")
    @classmethod
    def normalizar_observacao(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            return None
        if not 3 <= len(value) <= 1000:
            raise ValueError("A observação deve ter entre 3 e 1000 caracteres")
        return value

    @model_validator(mode="after")
    def exigir_observacao_na_reprovacao(self):
        if self.status == "reprovada" and not self.observacao_admin:
            raise ValueError("Informe a observação para reprovar a contestação")
        return self


class LojistaIntencaoProdutoOut(BaseModel):
    id: uuid.UUID
    titulo: str


class LojistaIntencaoConsumidorOut(BaseModel):
    id: uuid.UUID
    nome: str


class LojistaIntencaoCompraOut(BaseModel):
    id: uuid.UUID
    codigo: str
    produto: LojistaIntencaoProdutoOut
    consumidor: LojistaIntencaoConsumidorOut
    loja_id: uuid.UUID
    status: StatusIntencaoCompra
    criado_em: datetime
    decidido_em: datetime | None


class LojistaIntencaoCompraUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["compra_confirmada", "compra_nao_reconhecida"]


class LojistaIntencaoCompraDecisaoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    codigo: str
    produto_id: uuid.UUID
    loja_id: uuid.UUID
    status: StatusIntencaoCompra
    criado_em: datetime
    decidido_em: datetime
    decidido_por: uuid.UUID


class CategoriaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    nome: str


class CategoriaIn(BaseModel):
    nome: str


class ConsumerCatalogoLojaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    nome_loja: str
    descricao: str | None
    endereco_logradouro: str | None
    endereco_numero: str | None
    endereco_bairro: str | None
    endereco_cidade: str
    endereco_uf: str
    endereco_cep: str | None
    latitude: Decimal | None
    longitude: Decimal | None
    horario_funcionamento: dict | None
    whatsapp: str
    instagram: str | None
    facebook: str | None
    logo_url: str | None
    status: StatusLoja
    categoria_id: uuid.UUID | None = None
    categoria_nome: str | None = None


class ConsumerCatalogoProdutoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    loja_id: uuid.UUID
    categoria_id: uuid.UUID
    titulo: str
    descricao: str | None
    preco_base: Decimal
    preco_promocional: Decimal | None = None
    foto_principal_url: str | None
    ativo: bool
    variacoes: list["VariacaoProdutoOut"] = Field(default_factory=list)


class ConsumerCatalogoOut(BaseModel):
    lojas: list[ConsumerCatalogoLojaOut]
    produtos: list[ConsumerCatalogoProdutoOut]
    categorias: list[CategoriaOut]


class AvaliacaoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    loja_id: uuid.UUID
    usuario_id: uuid.UUID
    nota: int
    comentario: str | None
    foto_url: str
    criado_em: datetime


class ConsumerAvaliacaoCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    intencao_id: uuid.UUID
    nota: int = Field(strict=True, ge=1, le=5)
    comentario: str | None = None


class ConsumerAvaliacaoElegibilidadeOut(BaseModel):
    elegivel: bool
    ja_avaliou: bool
    intencao_id: uuid.UUID | None = None
    produto_id: uuid.UUID | None = None
    produto_titulo: str | None = None
    loja_id: uuid.UUID | None = None
    loja_nome: str | None = None


class ConsumerAvaliacaoUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    nota: int = Field(default=None, strict=True, ge=1, le=5)
    comentario: str | None = None


class ConsumerAvaliacaoFotoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    url: str
    criado_em: datetime


class ConsumerAvaliacaoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    loja_id: uuid.UUID
    intencao_id: uuid.UUID | None = None
    produto_id: uuid.UUID | None = None
    produto_titulo: str | None = None
    loja_nome: str | None = None
    nota: int
    comentario: str | None
    foto_url: str
    criado_em: datetime
    fotos: list[ConsumerAvaliacaoFotoOut] = Field(default_factory=list)


class ConsumerPontosMovimentacaoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    loja_id: uuid.UUID
    tipo: TipoTransacaoPontos
    quantidade: int
    avaliacao_id: uuid.UUID | None
    descricao: str | None
    criado_em: datetime


class ConsumerPontosSaldoLojaOut(BaseModel):
    loja_id: uuid.UUID
    saldo: int


class ConsumerPontosOut(BaseModel):
    saldo_total: int
    saldos_por_loja: list[ConsumerPontosSaldoLojaOut]
    historico: list[ConsumerPontosMovimentacaoOut]


class DashboardOut(BaseModel):
    total_lojas_aprovadas: int
    total_lojas_pendentes: int
    total_lojas_rejeitadas: int
    total_produtos: int
    total_produtos_ativos: int
    total_usuarios: int
    total_consumidores: int
    total_lojistas: int
    total_avaliacoes: int
    total_visualizacoes: int
    engajamento_proxy: int



class LojaDetailOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    lojista_id: uuid.UUID
    nome_loja: str
    descricao: str | None = None
    endereco_logradouro: str | None = None
    endereco_numero: str | None = None
    endereco_bairro: str | None = None
    endereco_cidade: str
    endereco_uf: str
    endereco_cep: str | None = None
    latitude: Decimal | None = None
    longitude: Decimal | None = None
    horario_funcionamento: dict | None = None
    whatsapp: str
    instagram: str | None = None
    facebook: str | None = None
    logo_url: str | None = None
    categoria_id: uuid.UUID | None = None
    categoria_nome: str | None = None
    status: StatusLoja
    motivo_rejeicao: str | None = None
    aprovado_por: uuid.UUID | None = None
    aprovado_em: datetime | None = None
    criado_em: datetime
    atualizado_em: datetime


class LojaCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    nome_loja: str
    descricao: str | None = None
    endereco_logradouro: str | None = None
    endereco_numero: str | None = None
    endereco_bairro: str | None = None
    endereco_cidade: str
    endereco_uf: str = Field(min_length=2, max_length=2)
    endereco_cep: str | None = None
    latitude: Decimal | None = None
    longitude: Decimal | None = None
    horario_funcionamento: dict | None = None
    whatsapp: str
    instagram: str | None = None
    facebook: str | None = None
    logo_url: str | None = None
    categoria_id: uuid.UUID | None = None

    @field_validator("nome_loja")
    @classmethod
    def validar_nome_loja(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("nome_loja não pode ser vazio")
        return v.strip()

    @field_validator("whatsapp")
    @classmethod
    def validar_whatsapp(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("whatsapp não pode ser vazio")
        return v.strip()

    @field_validator("endereco_cidade")
    @classmethod
    def validar_cidade(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("endereco_cidade não pode ser vazio")
        return v.strip()

    @field_validator("endereco_uf")
    @classmethod
    def validar_uf(cls, v: str) -> str:
        if not v or len(v.strip()) != 2:
            raise ValueError("endereco_uf deve conter exatamente 2 caracteres")
        return v.strip().upper()


class LojaUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    nome_loja: str | None = None
    descricao: str | None = None
    endereco_logradouro: str | None = None
    endereco_numero: str | None = None
    endereco_bairro: str | None = None
    endereco_cidade: str | None = None
    endereco_uf: str | None = Field(default=None, min_length=2, max_length=2)
    endereco_cep: str | None = None
    latitude: Decimal | None = None
    longitude: Decimal | None = None
    horario_funcionamento: dict | None = None
    whatsapp: str | None = None
    instagram: str | None = None
    facebook: str | None = None
    logo_url: str | None = None
    categoria_id: uuid.UUID | None = None

    @field_validator("nome_loja")
    @classmethod
    def validar_nome_loja(cls, v: str | None) -> str | None:
        if v is not None:
            if not v.strip():
                raise ValueError("nome_loja não pode ser vazio")
            return v.strip()
        return v

    @field_validator("whatsapp")
    @classmethod
    def validar_whatsapp(cls, v: str | None) -> str | None:
        if v is not None:
            if not v.strip():
                raise ValueError("whatsapp não pode ser vazio")
            return v.strip()
        return v

    @field_validator("endereco_cidade")
    @classmethod
    def validar_cidade(cls, v: str | None) -> str | None:
        if v is not None:
            if not v.strip():
                raise ValueError("endereco_cidade não pode ser vazio")
            return v.strip()
        return v

    @field_validator("endereco_uf")
    @classmethod
    def validar_uf(cls, v: str | None) -> str | None:
        if v is not None:
            if len(v.strip()) != 2:
                raise ValueError("endereco_uf deve conter exatamente 2 caracteres")
            return v.strip().upper()
        return v


class VariacaoProdutoIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tamanho: str | None = None
    cor: str | None = None
    preco: Decimal | None = Field(default=None, ge=0)
    sku: str | None = None
    ativo: bool = True


class VariacaoProdutoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    produto_id: uuid.UUID
    tamanho: str | None = None
    cor: str | None = None
    preco: Decimal | None = None
    sku: str | None = None
    ativo: bool = True


class ProdutoFotoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    produto_id: uuid.UUID
    url: str
    ordem: int
    criado_em: datetime


class ProdutoLojistaCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    categoria_id: uuid.UUID
    titulo: str
    descricao: str | None = None
    preco_base: Decimal = Field(ge=0)
    preco_promocional: Decimal | None = None
    foto_principal_url: str | None = None
    ativo: bool = True
    variacoes: list[VariacaoProdutoIn] | None = None

    @field_validator("titulo")
    @classmethod
    def validar_titulo(cls, v: str) -> str:
        if not v or not v.strip() or len(v.strip()) < 2:
            raise ValueError("O título do produto deve ter no mínimo 2 caracteres")
        return v.strip()

    @model_validator(mode="after")
    def validar_precos(self):
        if self.preco_promocional is not None:
            if self.preco_promocional < 0:
                raise ValueError("O preço promocional não pode ser negativo")
            if self.preco_promocional >= self.preco_base:
                raise ValueError("O preço promocional deve ser menor que o preço base")
        return self


class ProdutoLojistaUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    categoria_id: uuid.UUID | None = None
    titulo: str | None = None
    descricao: str | None = None
    preco_base: Decimal | None = Field(default=None, ge=0)
    preco_promocional: Decimal | None = None
    foto_principal_url: str | None = None
    ativo: bool | None = None
    variacoes: list[VariacaoProdutoIn] | None = None

    @field_validator("titulo")
    @classmethod
    def validar_titulo(cls, v: str | None) -> str | None:
        if v is not None:
            if not v.strip() or len(v.strip()) < 2:
                raise ValueError("O título do produto deve ter no mínimo 2 caracteres")
            return v.strip()
        return v

    @model_validator(mode="after")
    def validar_precos(self):
        if self.preco_promocional is not None and self.preco_base is not None:
            if self.preco_promocional < 0:
                raise ValueError("O preço promocional não pode ser negativo")
            if self.preco_promocional >= self.preco_base:
                raise ValueError("O preço promocional deve ser menor que o preço base")
        return self


class ProdutoLojistaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    loja_id: uuid.UUID
    categoria_id: uuid.UUID
    categoria_nome: str | None = None
    titulo: str
    descricao: str | None = None
    preco_base: Decimal
    preco_promocional: Decimal | None = None
    foto_principal_url: str | None = None
    ativo: bool
    criado_em: datetime
    atualizado_em: datetime
    fotos: list[ProdutoFotoOut] = Field(default_factory=list)
    variacoes: list[VariacaoProdutoOut] = Field(default_factory=list)


class LojistaAvaliacaoFotoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    url: str
    criado_em: datetime


class LojistaAvaliacaoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    loja_id: uuid.UUID
    nota: int
    comentario: str | None = None
    foto_url: str | None = None
    criado_em: datetime
    consumidor_nome: str
    fotos: list[LojistaAvaliacaoFotoOut] = Field(default_factory=list)


class LojistaProdutoMaisVisualizadoOut(BaseModel):
    produto_id: uuid.UUID
    titulo: str
    visualizacoes: int
    preco_base: Decimal
    preco_promocional: Decimal | None = None
    foto_principal_url: str | None = None


class LojistaMetricasOut(BaseModel):
    total_produtos: int
    produtos_ativos: int
    visualizacoes_loja: int
    visualizacoes_produtos: int
    visualizacoes_total: int
    visualizacoes_30_dias: int
    intencoes_total: int
    intencoes_pendentes: int
    intencoes_confirmadas: int
    intencoes_nao_reconhecidas: int
    taxa_conversao: float
    avaliacoes_total: int
    nota_media: float
    produtos_mais_visualizados: list[LojistaProdutoMaisVisualizadoOut] = Field(
        default_factory=list
    )


