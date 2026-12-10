var e=`"""Protótipo local. As regras são convenções experimentais, não gramática geral de Libras."""

from dataclasses import dataclass
import math
from typing import Protocol, Sequence
import unicodedata


def normalize(label: str) -> str:
    if not isinstance(label, str) or not label.strip():
        raise ValueError("A glosa precisa ser uma string não vazia.")
    return unicodedata.normalize("NFC", " ".join(label.split())).upper()


# Tabela 3, p. 49, Carneiro (2026). A ordem não define IDs do reconhecedor.
VOCABULARY = tuple(map(normalize, (
    "Agarrar", "Agora", "Amar", "Apagar", "Assustar", "Atrasar", "Avião",
    "Boliche", "Bom", "Cachorro", "Como", "Contar", "Desculpa", "Dever",
    "Doce", "Doente", "Escola", "Eu", "Gelo", "Gostar", "Ir", "Legal",
    "Leite", "Limpar", "Livro", "Médico", "Melhor", "Molhar", "Noite",
    "Ouvir", "Parar", "Partir", "Pegar", "Perder", "Poder", "Por Favor",
    "Por quê?", "Quê?", "Querer", "Rápido", "Remédio", "Saber", "Sentar",
    "Sentir", "Tchau", "Tempo", "Trabalhar", "Você", "Você Mesmo", "Zero",
)))
MAX_PHRASE_GLOSSES = 10
RULES_VERSION = "rules-v0.4"
VOCABULARY_SOURCE = "Tabela 3, p. 49, Carneiro (2026)"


@dataclass(frozen=True)
class Translation:
    status: str
    glosses: tuple[str, ...]
    text: str | None = None
    rule: str | None = None
    reason: str | None = None


class Translator(Protocol):
    def translate(self, glosses: Sequence[str]) -> Translation: ...


@dataclass(frozen=True)
class VerbSpec:
    present: tuple[str, str]
    infinitive: str
    frame: str = "direct"
    imperative: str | None = None
    infinitive_prefix: str | None = None


@dataclass(frozen=True)
class NounSpec:
    word: str
    article: str
    bare: bool = False
    destination: bool = False


class UnsupportedClause(ValueError):
    """Uma construção para a qual o tradutor ainda não tem regra."""


class RuleTranslator:
    """Linearizador léxico-sintático determinístico para o vocabulário do estudo."""

    subjects = {
        "EU": ("Eu", 0),
        "VOCÊ": ("Você", 1),
        "VOCÊ MESMO": ("Você mesmo", 1),
    }
    verbs = {
        "AGARRAR": VerbSpec(("agarro", "agarra"), "agarrar", imperative="agarre"),
        "AMAR": VerbSpec(("amo", "ama"), "amar", imperative="ame"),
        "APAGAR": VerbSpec(("apago", "apaga"), "apagar", imperative="apague"),
        "ASSUSTAR": VerbSpec(("assusto", "assusta"), "assustar", imperative="assuste"),
        "ATRASAR": VerbSpec(("atraso", "atrasa"), "atrasar", imperative="atrase"),
        "CONTAR": VerbSpec(("conto", "conta"), "contar", imperative="conte"),
        "DEVER": VerbSpec(("devo", "deve"), "dever", frame="modal", infinitive_prefix=""),
        "GOSTAR": VerbSpec(("gosto", "gosta"), "gostar", frame="de", imperative="goste", infinitive_prefix="de"),
        "IR": VerbSpec(("vou", "vai"), "ir", frame="a", imperative="vá"),
        "LIMPAR": VerbSpec(("limpo", "limpa"), "limpar", imperative="limpe"),
        "MOLHAR": VerbSpec(("molho", "molha"), "molhar", imperative="molhe"),
        "OUVIR": VerbSpec(("escuto", "escuta"), "escutar", imperative="escute"),
        "PARAR": VerbSpec(("paro", "para"), "parar", frame="intransitive", imperative="pare", infinitive_prefix="de"),
        "PARTIR": VerbSpec(("parto", "parte"), "partir", frame="intransitive", imperative="parta"),
        "PEGAR": VerbSpec(("pego", "pega"), "pegar", imperative="pegue"),
        "PERDER": VerbSpec(("perco", "perde"), "perder", imperative="perca"),
        "PODER": VerbSpec(("posso", "pode"), "poder", frame="modal", infinitive_prefix=""),
        "QUERER": VerbSpec(("quero", "quer"), "querer", imperative="queira", infinitive_prefix=""),
        "SABER": VerbSpec(("sei", "sabe"), "saber", imperative="saiba", infinitive_prefix=""),
        "SENTAR": VerbSpec(("sento", "senta"), "sentar", frame="intransitive", imperative="sente"),
        "SENTIR": VerbSpec(("me sinto", "se sente"), "sentir", frame="predicate", imperative="sinta-se"),
        "TRABALHAR": VerbSpec(("trabalho", "trabalha"), "trabalhar", frame="intransitive", imperative="trabalhe"),
    }
    nouns = {
        "AVIÃO": NounSpec("avião", "o"),
        "BOLICHE": NounSpec("boliche", "o", destination=True),
        "CACHORRO": NounSpec("cachorro", "o"),
        "DOCE": NounSpec("doce", "o", bare=True),
        "ESCOLA": NounSpec("escola", "a", destination=True),
        "GELO": NounSpec("gelo", "o", bare=True),
        "LEITE": NounSpec("leite", "o", bare=True),
        "LIVRO": NounSpec("livro", "o"),
        "MÉDICO": NounSpec("médico", "o", destination=True),
        "REMÉDIO": NounSpec("remédio", "o", bare=True),
        "TEMPO": NounSpec("tempo", "o"),
        "ZERO": NounSpec("zero", "o", bare=True),
    }
    adjectives = {
        "BOM": {"o": "bom", "a": "boa"},
        "DOENTE": {"o": "doente", "a": "doente"},
        "LEGAL": {"o": "legal", "a": "legal"},
        "MELHOR": {"o": "melhor", "a": "melhor"},
        "RÁPIDO": {"o": "rápido", "a": "rápida"},
    }
    feeling_states = {"DOENTE": "doente", "LEGAL": "legal", "MELHOR": "melhor"}
    adjuncts = {"AGORA": "agora", "NOITE": "à noite"}
    standalone = {
        "BOM": "Bom.",
        "COMO": "Como?",
        "DESCULPA": "Desculpa.",
        "EU": "Eu.",
        "LEGAL": "Legal.",
        "POR FAVOR": "Por favor.",
        "POR QUÊ?": "Por quê?",
        "QUÊ?": "O quê?",
        "TCHAU": "Tchau.",
        "VOCÊ": "Você.",
        "VOCÊ MESMO": "Você mesmo.",
        "ZERO": "Zero.",
    }
    question_words = {"COMO": "Como", "POR QUÊ?": "Por que", "QUÊ?": "O que"}
    direct_overrides = {
        ("QUERER", "LIVRO"): "um livro",
    }

    @staticmethod
    def _lower_initial(text: str) -> str:
        return text[:1].lower() + text[1:]

    def _complement(self, verb: str, glosses: list[str], question: str | None) -> str:
        frame = self.verbs[verb].frame
        if question == "QUÊ?":
            if glosses or frame not in {"direct", "de"}:
                raise UnsupportedClause("QUÊ? precisa ocupar um complemento compatível e livre.")
            return ""
        if frame == "modal":
            raise UnsupportedClause(f"{verb} precisa de um verbo principal neste padrão.")
        if frame == "predicate":
            if len(glosses) == 1 and glosses[0] in self.feeling_states:
                return self.feeling_states[glosses[0]]
            if not glosses and question == "COMO":
                return ""
            raise UnsupportedClause("A regra de SENTIR precisa de um estado como DOENTE ou MELHOR.")
        if not glosses:
            return ""
        if frame == "intransitive":
            raise UnsupportedClause(f"A regra de {verb} não admite esse complemento.")

        noun_label, *modifiers = glosses
        noun = self.nouns.get(noun_label)
        if noun is None or len(modifiers) > 1 or (modifiers and modifiers[0] not in self.adjectives):
            raise UnsupportedClause(f"O complemento de {verb} precisa ser um substantivo com até um adjetivo.")
        if frame == "a":
            if not noun.destination:
                raise UnsupportedClause("A regra de IR precisa de um destino do léxico.")
            prefix = "à" if noun.article == "a" else "ao"
            phrase = f"{prefix} {noun.word}"
        elif frame == "de":
            prefix = "de" if noun.bare else {"o": "do", "a": "da"}[noun.article]
            phrase = f"{prefix} {noun.word}"
        else:
            default = noun.word if noun.bare else f"{noun.article} {noun.word}"
            phrase = self.direct_overrides.get((verb, noun_label), default)

        if modifiers:
            adjective = self.adjectives[modifiers[0]][noun.article]
            return f"{phrase} {adjective}"
        return phrase

    def _verb_tail(
        self, verb: str, complements: list[str], person: int, question: str | None = None
    ) -> tuple[list[str], str, str]:
        spec = self.verbs[verb]
        words: list[str] = []
        rule = verb
        main_verb = verb
        if complements and complements[0] in self.verbs:
            if spec.infinitive_prefix is None:
                raise UnsupportedClause(f"A regra de {verb} não admite outro verbo como complemento.")
            main_verb, *complements = complements
            main_spec = self.verbs[main_verb]
            if spec.infinitive_prefix:
                words.append(spec.infinitive_prefix)
            if main_spec.frame == "predicate":
                words.append(("me", "se")[person])
            words.append(main_spec.infinitive)
            kind = "MODAL" if spec.frame == "modal" or verb == "SABER" else "INFINITIVE"
            rule = f"{kind}:{verb}:{main_verb}"
        complement = self._complement(main_verb, complements, question)
        if complement:
            words.append(complement)
        return words, rule, self.verbs[main_verb].frame

    def _split_adjuncts(self, tokens: tuple[str, ...]) -> tuple[list[str], list[str]]:
        body = list(tokens)
        while body and body[0] in self.adjuncts:
            body.pop(0)
        while body and body[-1] in self.adjuncts:
            body.pop()
        found = []
        for marker, text in self.adjuncts.items():
            count = tokens.count(marker)
            if count > 1:
                raise UnsupportedClause(f"O marcador temporal {marker} foi repetido.")
            if marker in body:
                raise UnsupportedClause(f"O marcador temporal {marker} deve ficar no início ou no fim da oração.")
            if count:
                found.append(text)
        return body, found

    def _clause(self, tokens: tuple[str, ...], question: str | None = None) -> tuple[str, str]:
        body, adjuncts = self._split_adjuncts(tokens)
        if not body or body[0] not in self.subjects:
            raise UnsupportedClause("Esta regra precisa de um sujeito explícito no início da oração.")
        subject, person = self.subjects[body[0]]
        if len(body) >= 2 and body[1] in self.verbs:
            verb = body[1]
            complements = body[2:]
            order = "SV" if not complements else "SVO"
        elif body[-1] in self.verbs:
            verb = body[-1]
            complements = body[1:-1]
            order = "SOV"
        else:
            raise UnsupportedClause("Esta regra precisa de um verbo após o sujeito ou o complemento.")

        tail, rule, terminal_frame = self._verb_tail(verb, complements, person, question)
        text = " ".join([subject, self.verbs[verb].present[person], *tail, *adjuncts])
        if question:
            prefix = "Do que" if question == "QUÊ?" and terminal_frame == "de" else self.question_words[question]
            return f"{prefix} {self._lower_initial(text)}?", f"QUESTION:{order}:{rule}"
        return text + ".", f"{order}:{rule}"

    def _request(self, tokens: tuple[str, ...]) -> tuple[str, str]:
        body, adjuncts = self._split_adjuncts(tokens)
        if not body or body[0] not in self.verbs:
            raise UnsupportedClause("A regra de pedido precisa de um verbo logo após POR FAVOR ou o adjunto inicial.")
        verb, *complements = body
        imperative = self.verbs[verb].imperative
        if imperative is None:
            raise UnsupportedClause(f"A regra de pedido não prevê um imperativo para {verb}.")
        tail, rule, _ = self._verb_tail(verb, complements, person=1)
        return " ".join(["Por favor,", imperative, *tail, *adjuncts]) + ".", f"REQUEST:{rule}"

    def _statement(self, tokens: tuple[str, ...]) -> tuple[str, str]:
        subjects = [index for index, token in enumerate(tokens) if token in self.subjects]
        if len(subjects) < 2:
            return self._clause(tokens)
        if len(subjects) > 2:
            raise UnsupportedClause("A frase pode reunir até duas orações com sujeito explícito.")
        boundary = subjects[1]
        first, first_rule = self._clause(tokens[:boundary])
        second, second_rule = self._clause(tokens[boundary:])
        if first == second:
            raise UnsupportedClause("A frase repete a mesma oração sem indicar outra ação.")
        return f"{first[:-1]} e {self._lower_initial(second)}", f"COORD:{first_rule}+{second_rule}"

    def translate(self, glosses: Sequence[str]) -> Translation:
        if isinstance(glosses, (str, bytes)):
            raise TypeError("Use uma lista de glosas; rótulos compostos são um único item.")
        tokens = tuple(normalize(g) for g in glosses)
        if not tokens:
            return Translation("empty", tokens, reason="Nenhuma glosa recebida.")
        unknown = [g for g in tokens if g not in VOCABULARY]
        if unknown:
            return Translation("unknown_gloss", tokens, reason="Fora do vocabulário: " + ", ".join(unknown))
        if len(tokens) > MAX_PHRASE_GLOSSES:
            return Translation(
                "unsupported", tokens, reason=f"Use até {MAX_PHRASE_GLOSSES} glosas por frase."
            )
        if len(tokens) == 1 and tokens[0] in self.standalone:
            return Translation("ok", tokens, self.standalone[tokens[0]], f"UTTERANCE:{tokens[0]}")

        marker = tokens[0]
        try:
            if marker in self.question_words:
                text, rule = self._clause(tokens[1:], question=marker)
            elif marker == "POR FAVOR":
                text, rule = self._request(tokens[1:])
            else:
                text, rule = self._statement(tokens)
        except UnsupportedClause as error:
            return Translation("unsupported", tokens, reason=str(error))
        return Translation("ok", tokens, text, rule)


@dataclass(frozen=True)
class GlossEvent:
    event_id: str
    gloss: str

    def __post_init__(self):
        if not isinstance(self.event_id, str) or not self.event_id.strip():
            raise ValueError("O contrato provisório exige event_id não vazio.")
        object.__setattr__(self, "gloss", normalize(self.gloss))


@dataclass(frozen=True)
class Phrase:
    number: int
    events: tuple[GlossEvent, ...]
    started_at: float
    last_event_at: float
    closed_at: float
    reason: str

    @property
    def glosses(self) -> tuple[str, ...]:
        return tuple(e.gloss for e in self.events)


class PhraseAssembler:
    """Uma sessão, um emissor; tempos monotônicos de recepção, em segundos."""

    def __init__(self, timeout: float = 2.0, max_session_events: int = 10000):
        if not math.isfinite(timeout) or timeout <= 0:
            raise ValueError("timeout precisa ser positivo e finito.")
        if max_session_events <= 0:
            raise ValueError("max_session_events precisa ser positivo.")
        self.timeout = timeout
        self.max_session_events = max_session_events
        self._seen: dict[str, str] = {}
        self._pending: list[GlossEvent] = []
        self._observed = -math.inf
        self._started = 0.0
        self._last = 0.0
        self._number = 0

    @property
    def pending_glosses(self) -> tuple[str, ...]:
        return tuple(e.gloss for e in self._pending)

    def _observe(self, now: float) -> None:
        if not math.isfinite(now) or now < 0 or now < self._observed:
            raise ValueError("Tempo de recepção deve ser finito, não negativo e não retroceder.")
        self._observed = now

    def _close(self, now: float, reason: str) -> tuple[Phrase, ...]:
        if not self._pending:
            return ()
        self._number += 1
        phrase = Phrase(self._number, tuple(self._pending), self._started, self._last, now, reason)
        self._pending = []
        return (phrase,)

    def advance(self, now: float) -> tuple[Phrase, ...]:
        self._observe(now)
        if self._pending and now >= self._last + self.timeout:
            return self._close(now, "inactivity")
        return ()

    def push(self, event: GlossEvent, now: float) -> tuple[Phrase, ...]:
        old = self._seen.get(event.event_id)
        if old is not None and old != event.gloss:
            raise ValueError("event_id reutilizado com outra glosa; revisões não estão implementadas.")
        if old is None and len(self._seen) >= self.max_session_events:
            raise ValueError("Limite da sessão atingido; finalize-a e crie outra sessão.")
        closed = self.advance(now)
        if old is not None:
            return closed  # Reenvio não reinicia o prazo nem volta a acrescentar a glosa.
        self._seen[event.event_id] = event.gloss
        if not self._pending:
            self._started = now
        self._last = now
        self._pending.append(event)
        return closed

    def finish(self, now: float) -> tuple[Phrase, ...]:
        closed = self.advance(now)
        return closed or self._close(now, "manual")
`,t=`"""Catálogo extensível de sequências candidatas com seis a dez glosas."""

import csv
from functools import lru_cache
from io import StringIO
from itertools import product
from typing import NamedTuple

from prototipo.core import MAX_PHRASE_GLOSSES, RuleTranslator


MIN_CATALOG_GLOSSES = 6
CATALOG_LENGTHS = tuple(range(MIN_CATALOG_GLOSSES, MAX_PHRASE_GLOSSES + 1))

# Cada item é um predicado. As combinações entre orações compartilham um tema.
TOPICS = {
    "Escola e trabalho": (
        "TRABALHAR", "PARAR TRABALHAR", "PODER TRABALHAR",
        "IR ESCOLA", "DEVER IR ESCOLA", "QUERER IR ESCOLA", "GOSTAR ESCOLA",
        "LIMPAR ESCOLA", "PODER LIMPAR ESCOLA",
    ),
    "Livros": (
        "GOSTAR LIVRO", "GOSTAR LIVRO BOM", "QUERER LIVRO",
        "QUERER PEGAR LIVRO BOM", "PEGAR LIVRO", "PODER PEGAR LIVRO BOM",
        "DEVER LIMPAR LIVRO", "PARAR MOLHAR LIVRO BOM",
    ),
    "Saúde": (
        "SENTIR DOENTE", "SENTIR MELHOR", "PODER SENTIR MELHOR", "IR MÉDICO",
        "DEVER IR MÉDICO", "QUERER REMÉDIO", "PODER PEGAR REMÉDIO",
    ),
    "Lanche": (
        "GOSTAR DOCE", "GOSTAR LEITE", "GOSTAR GELO", "QUERER LEITE BOM",
        "QUERER DOCE BOM", "PEGAR GELO", "PODER PEGAR DOCE BOM", "PODER PEGAR LEITE",
    ),
    "Viagem": (
        "PARTIR", "ATRASAR", "PEGAR AVIÃO", "DEVER PEGAR AVIÃO",
        "PERDER AVIÃO", "PODER PEGAR AVIÃO", "QUERER PEGAR AVIÃO",
    ),
    "Cachorro": (
        "AMAR CACHORRO", "GOSTAR CACHORRO", "OUVIR CACHORRO",
        "PEGAR CACHORRO", "PODER OUVIR CACHORRO", "PARAR ASSUSTAR CACHORRO",
    ),
    "Boliche": (
        "GOSTAR BOLICHE", "IR BOLICHE", "QUERER IR BOLICHE",
        "PODER IR BOLICHE", "DEVER IR BOLICHE",
    ),
}


class CatalogEntry(NamedTuple):
    tema: str
    glosses: tuple[str, ...]
    text: str


def _sequences():
    subjects = (("EU", "VOCÊ"), ("VOCÊ", "EU"))
    times = ((), ("AGORA",), ("NOITE",))
    for topic, patterns in TOPICS.items():
        predicates = [tuple(pattern.split()) for pattern in patterns]
        for first, second in product(predicates, repeat=2):
            if first == second:
                continue
            for (subject_a, subject_b), (time_a, time_b) in product(subjects, product(times, repeat=2)):
                if time_a and time_a == time_b:
                    continue
                yield topic, (subject_a, *first, *time_a, subject_b, *second, *time_b)

    # O marcador encabeça uma única oração. Estes predicados admitem a leitura
    # de pergunta ou pedido proposta, sem completar intenções ausentes.
    for topic, patterns in (
        ("Livros", ("PODER PEGAR LIVRO BOM", "DEVER LIMPAR LIVRO BOM")),
        ("Lanche", ("PODER PEGAR DOCE BOM", "PODER PEGAR LEITE BOM")),
    ):
        for marker, subject, predicate, time in product(
            ("COMO", "POR QUÊ?"), ("EU", "VOCÊ"), patterns, times
        ):
            yield topic, (marker, subject, *predicate.split(), *time)
    for time in times[1:]:
        yield "Livros", ("POR FAVOR", "PARAR", "MOLHAR", "LIVRO", "BOM", *time)


@lru_cache(maxsize=1)
def generate_catalog() -> dict[int, tuple[CatalogEntry, ...]]:
    """Enumera todas as combinações que os padrões acima delimitam."""
    translator = RuleTranslator()
    buckets = {length: [] for length in CATALOG_LENGTHS}
    seen = set()
    for topic, glosses in _sequences():
        if len(glosses) not in buckets or glosses in seen:
            continue
        result = translator.translate(glosses)
        if result.status != "ok" or result.text is None:
            raise ValueError(f"O catálogo contém um padrão sem tradução: {glosses!r}")
        seen.add(glosses)
        buckets[len(glosses)].append(CatalogEntry(topic, glosses, result.text))
    return {length: tuple(entries) for length, entries in buckets.items()}


def catalog_example(length: int, index: int) -> dict:
    catalog = generate_catalog()
    if length not in catalog:
        raise ValueError(f"Escolha uma quantidade de {MIN_CATALOG_GLOSSES} a {MAX_PHRASE_GLOSSES}.")
    entries = catalog[length]
    if not 0 <= index < len(entries):
        raise ValueError("O exemplo solicitado está fora do catálogo.")
    topic, glosses, text = entries[index]
    return {"tema": topic, "glosses": glosses, "text": text, "index": index, "count": len(entries)}


def catalog_csv() -> str:
    output = StringIO(newline="")
    writer = csv.writer(output, delimiter=";")
    writer.writerow(("quantidade", "tema", "glosas", "português", "revisão"))
    for length, entries in generate_catalog().items():
        for topic, glosses, text in entries:
            writer.writerow((length, topic, " | ".join(glosses), text, "pendente"))
    return output.getvalue()
`,n=`"""Sessões concorrentes para simulação e recepção de glosas em tempo real."""

from __future__ import annotations

from dataclasses import asdict
import math
from threading import Condition, RLock, Thread
import time
from typing import Any, Callable, Sequence
from uuid import uuid4

from prototipo.core import GlossEvent, Phrase, PhraseAssembler, RuleTranslator, normalize


Clock = Callable[[], float]


class SessionStateError(RuntimeError):
    """A operação não é válida no estado atual da sessão."""


class TranslationSession:
    """Mantém uma frase e usa tempo ativo, que congela enquanto a sessão pausa."""

    def __init__(
        self,
        *,
        source: str,
        timeout_seconds: float,
        simulated_glosses: Sequence[str] = (),
        delay_seconds: float = 0.72,
        clock: Clock = time.monotonic,
        background: bool = True,
    ):
        if source not in {"simulator", "external"}:
            raise ValueError("source precisa ser 'simulator' ou 'external'.")
        if not math.isfinite(delay_seconds) or delay_seconds < 0:
            raise ValueError("delay_seconds precisa ser finito e não negativo.")
        if not background and source != "simulator":
            raise ValueError("Sessões externas precisam do serviço HTTP.")

        self.id = uuid4().hex
        self.source = source
        self.timeout_seconds = timeout_seconds
        self.delay_seconds = delay_seconds
        self.expected_count = len(simulated_glosses) if source == "simulator" else None
        self._simulated_glosses = tuple(simulated_glosses)
        self._simulated_index = 0
        self._clock = clock
        self._assembler = PhraseAssembler(timeout_seconds)
        self._translator = RuleTranslator()
        self._lock = RLock()
        self._condition = Condition(self._lock)
        self._started_wall = clock()
        self._paused_at_wall: float | None = None
        self._paused_total = 0.0
        self._phase = "streaming" if source == "simulator" else "idle"
        self._cancelled = False
        self._received_glosses: list[str] = []
        self._last_event_active: float | None = None
        self._translation: dict[str, Any] | None = None
        self._close_reason: str | None = None
        if background:
            Thread(target=self._run, name=f"session-{self.id[:8]}", daemon=True).start()

    def _active_now_locked(self) -> float:
        wall_now = self._paused_at_wall if self._paused_at_wall is not None else self._clock()
        return wall_now - self._started_wall - self._paused_total

    def _refresh_simulator_locked(self) -> None:
        if (
            self.source != "simulator" or self._cancelled
            or self._phase == "complete" or self._paused_at_wall is not None
        ):
            return
        now = self._active_now_locked()
        while self._simulated_index < len(self._simulated_glosses):
            next_index = self._simulated_index + 1
            scheduled_at = next_index * self.delay_seconds
            if scheduled_at > now:
                return
            gloss = self._simulated_glosses[self._simulated_index]
            self._push_locked(GlossEvent(f"sim-{next_index}", gloss), event_time=scheduled_at)
            self._simulated_index = next_index

        self._phase = "waiting"
        closed = self._assembler.advance(now)
        if closed:
            self._finalize_locked(closed[0])

    def _finalize_locked(self, phrase: Phrase) -> None:
        self._translation = asdict(self._translator.translate(phrase.glosses))
        self._close_reason = phrase.reason
        self._phase = "complete"
        self._condition.notify_all()

    def _push_locked(self, event: GlossEvent, event_time: float | None = None) -> None:
        if self._phase == "complete" or self._cancelled:
            raise SessionStateError("A sessão já foi encerrada.")

        now = self._active_now_locked() if event_time is None else event_time
        expired = self._assembler.advance(now)
        if expired:
            self._finalize_locked(expired[0])
            raise SessionStateError("A frase já foi concluída por inatividade.")

        previous_count = len(self._assembler.pending_glosses)
        self._assembler.push(event, now)
        self._received_glosses = list(self._assembler.pending_glosses)
        if len(self._received_glosses) > previous_count:
            self._last_event_active = now
            self._phase = "waiting" if self.source == "external" else "streaming"
        self._condition.notify_all()

    def push(self, event_id: str, gloss: str) -> dict[str, Any]:
        with self._condition:
            self._push_locked(GlossEvent(event_id, gloss))
            return self._snapshot_locked()

    def pause(self) -> dict[str, Any]:
        with self._condition:
            self._refresh_simulator_locked()
            if self._phase not in {"streaming", "waiting"}:
                raise SessionStateError("Somente uma sessão ativa pode ser pausada.")
            if self._paused_at_wall is None:
                self._paused_at_wall = self._clock()
            self._condition.notify_all()
            return self._snapshot_locked()

    def resume(self) -> dict[str, Any]:
        with self._condition:
            if self._paused_at_wall is None:
                raise SessionStateError("A sessão não está pausada.")
            self._paused_total += self._clock() - self._paused_at_wall
            self._paused_at_wall = None
            self._condition.notify_all()
            return self._snapshot_locked()

    def finish(self) -> dict[str, Any]:
        with self._condition:
            self._refresh_simulator_locked()
            if self._phase == "complete":
                return self._snapshot_locked()
            closed = self._assembler.finish(self._active_now_locked())
            if not closed:
                raise SessionStateError("Nenhuma glosa foi recebida.")
            self._finalize_locked(closed[0])
            return self._snapshot_locked()

    def cancel(self) -> None:
        with self._condition:
            self._cancelled = True
            self._phase = "cancelled"
            self._condition.notify_all()

    def _remaining_locked(self) -> float:
        if self._phase == "complete":
            return 0.0
        if self._last_event_active is None:
            return self.timeout_seconds
        elapsed = self._active_now_locked() - self._last_event_active
        return max(0.0, self.timeout_seconds - elapsed)

    def _snapshot_locked(self) -> dict[str, Any]:
        return {
            "session_id": self.id,
            "source": self.source,
            "phase": self._phase,
            "paused": self._paused_at_wall is not None,
            "glosses": list(self._received_glosses),
            "received_count": len(self._received_glosses),
            "expected_count": self.expected_count,
            "timeout_seconds": self.timeout_seconds,
            "remaining_seconds": round(self._remaining_locked(), 3),
            "close_reason": self._close_reason,
            "translation": self._translation,
        }

    def snapshot(self) -> dict[str, Any]:
        with self._condition:
            self._refresh_simulator_locked()
            return self._snapshot_locked()

    def _monitor_inactivity(self) -> None:
        while True:
            with self._condition:
                if self._cancelled or self._phase == "complete":
                    return
                if self._paused_at_wall is not None or self._last_event_active is None:
                    self._condition.wait(timeout=0.1)
                    continue

                now = self._active_now_locked()
                closed = self._assembler.advance(now)
                if closed:
                    self._finalize_locked(closed[0])
                    return
                self._phase = "waiting"
                self._condition.wait(timeout=min(self._remaining_locked(), 0.1))

    def _run(self) -> None:
        if self.source == "external":
            self._monitor_inactivity()
            return
        with self._condition:
            while not self._cancelled and self._phase != "complete":
                self._refresh_simulator_locked()
                if self._phase == "complete":
                    return
                if self._paused_at_wall is not None:
                    self._condition.wait()
                elif self._phase == "waiting":
                    self._condition.wait(timeout=self._remaining_locked())
                else:
                    next_event = (self._simulated_index + 1) * self.delay_seconds
                    self._condition.wait(timeout=max(0.0, next_event - self._active_now_locked()))


class SessionManager:
    def __init__(self, *, background: bool = True):
        self._background = background
        self._lock = RLock()
        self._sessions: dict[str, TranslationSession] = {}

    def create(
        self,
        *,
        source: str,
        timeout_seconds: float,
        glosses: Sequence[str] = (),
        delay_seconds: float = 0.72,
    ) -> TranslationSession:
        if source == "simulator" and not glosses:
            raise ValueError("Uma simulação precisa de pelo menos uma glosa.")
        if source == "simulator" and delay_seconds >= timeout_seconds:
            raise ValueError("O delay da simulação precisa ser menor que o timeout.")
        if len(glosses) > 100:
            raise ValueError("A simulação excede o limite de 100 glosas.")
        normalized_glosses = tuple(normalize(gloss) for gloss in glosses)
        session = TranslationSession(
            source=source,
            timeout_seconds=timeout_seconds,
            simulated_glosses=normalized_glosses,
            delay_seconds=delay_seconds,
            background=self._background,
        )
        with self._lock:
            self._sessions[session.id] = session
        return session

    def get(self, session_id: str) -> TranslationSession:
        with self._lock:
            session = self._sessions.get(session_id)
        if session is None:
            raise KeyError(session_id)
        return session

    def delete(self, session_id: str) -> None:
        with self._lock:
            session = self._sessions.pop(session_id, None)
        if session is None:
            raise KeyError(session_id)
        session.cancel()

    def close_all(self) -> None:
        with self._lock:
            sessions = list(self._sessions.values())
            self._sessions.clear()
        for session in sessions:
            session.cancel()
`,r=`"""Contratos de dados usados pelo servidor HTTP e pela demonstração no navegador."""

import math
from urllib.parse import parse_qs

from prototipo.catalogo import MIN_CATALOG_GLOSSES, catalog_example
from prototipo.core import MAX_PHRASE_GLOSSES, VOCABULARY, VOCABULARY_SOURCE


def vocabulary_payload() -> dict:
    return {
        "count": len(VOCABULARY),
        "source": VOCABULARY_SOURCE,
        "glosses": VOCABULARY,
        "max_phrase_glosses": MAX_PHRASE_GLOSSES,
        "min_catalog_glosses": MIN_CATALOG_GLOSSES,
    }


def catalog_payload(query: str) -> dict:
    params = parse_qs(query)
    length = int(params.get("length", [MIN_CATALOG_GLOSSES])[0])
    index = int(params.get("index", [0])[0])
    return catalog_example(length, index)


def _positive_number(payload: dict, field: str, default: float) -> float:
    value = payload.get(field, default)
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"O campo '{field}' precisa ser numérico.")
    result = float(value)
    if not math.isfinite(result) or result <= 0:
        raise ValueError(f"O campo '{field}' precisa ser positivo e finito.")
    return result


def create_session(manager, payload: dict) -> dict:
    if not isinstance(payload, dict):
        raise ValueError("O corpo precisa ser um objeto JSON.")
    source = payload.get("source", "simulator")
    if not isinstance(source, str):
        raise ValueError("O campo 'source' precisa ser uma string.")
    glosses = payload.get("glosses", [])
    if not isinstance(glosses, list):
        raise ValueError("O campo 'glosses' precisa ser uma lista.")
    return manager.create(
        source=source,
        glosses=glosses,
        delay_seconds=_positive_number(payload, "delay_seconds", 0.72),
        timeout_seconds=_positive_number(payload, "timeout_seconds", 2.0),
    ).snapshot()
`,i=`"""Adaptador sem HTTP para executar o simulador e tradutor em um Web Worker."""

import json
from urllib.parse import urlsplit

from api.payloads import catalog_payload, create_session, vocabulary_payload
from api.sessions import SessionManager, SessionStateError
from prototipo.catalogo import catalog_csv


class BrowserApi:
    def __init__(self):
        self.sessions = SessionManager(background=False)

    def request(self, method: str, path: str, body: str) -> str:
        try:
            result = self._dispatch(method, path, body)
            return json.dumps({"result": result}, ensure_ascii=False)
        except (KeyError, ValueError, SessionStateError) as exc:
            return json.dumps({"error": str(exc)}, ensure_ascii=False)

    def _dispatch(self, method: str, path: str, body: str):
        url = urlsplit(path)
        if method == "GET":
            if url.path == "/vocabulary":
                return vocabulary_payload()
            if url.path == "/catalog":
                return catalog_payload(url.query)
            if url.path == "/catalog.csv":
                return catalog_csv()

        if method == "POST" and url.path == "/sessions":
            return create_session(self.sessions, json.loads(body))

        parts = url.path.strip("/").split("/")
        if 2 <= len(parts) <= 3 and parts[0] == "sessions":
            session_id = parts[1]
            session = self.sessions.get(session_id)
            if len(parts) == 2:
                if method == "GET":
                    return session.snapshot()
                if method == "DELETE":
                    self.sessions.delete(session_id)
                    return {"status": "deleted", "session_id": session_id}
            if len(parts) == 3 and method == "POST":
                actions = {"pause": session.pause, "resume": session.resume, "finish": session.finish}
                if parts[2] in actions:
                    return actions[parts[2]]()
        raise ValueError("Rota indisponível na demonstração.")
`;let a;async function o(a){let{loadPyodide:o}=await import(new URL(`pyodide.mjs`,a).href),s=await o({indexURL:a}),c={"prototipo/core.py":e,"prototipo/catalogo.py":t,"api/sessions.py":n,"api/payloads.py":r,"api/browser.py":i};s.FS.mkdir(`/tcc`),s.FS.mkdir(`/tcc/prototipo`),s.FS.mkdir(`/tcc/api`);for(let[e,t]of Object.entries(c))s.FS.writeFile(`/tcc/${e}`,t);return s.runPython(`import sys
sys.path.insert(0, "/tcc")
from api.browser import BrowserApi
BrowserApi().request`)}self.addEventListener(`message`,async({data:e})=>{try{a??=o(e.runtimeUrl).catch(e=>{throw a=void 0,e});let t=await a,n=JSON.parse(t(e.method,e.path,e.body));self.postMessage({id:e.id,...n})}catch(t){console.error(t),self.postMessage({id:e.id,error:`Não foi possível carregar o tradutor. Confira a conexão e tente novamente.`})}});