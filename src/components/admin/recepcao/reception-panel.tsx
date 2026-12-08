"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  CarFront,
  Plus,
  ArrowUpRight,
  Clock3,
  Wrench,
  MessageCircle,
  CheckCheck,
  Loader2,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import { useDB } from "@/lib/store";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { receptionApi, ReceptionSetupError } from "@/lib/recepcao/client";
import {
  displayDate,
  kmLabel,
  normalizePlate,
  reminderDue,
  validPlate,
  whatsappUrl,
} from "@/lib/recepcao/utils";
import {
  OS_STATUS,
  type PainelRecepcao,
  type ResultadoBusca,
  type VeiculoDetalhe,
} from "@/lib/recepcao/types";
import { PhotoReader } from "./photo-reader";
import { VehicleEditor } from "./vehicle-editor";
import { VisitEditor } from "./visit-editor";
import { VehicleDetail } from "./vehicle-detail";
import styles from "./recepcao.module.css";

export function ReceptionPanel({
  initialVehicleId,
}: {
  initialVehicleId?: string;
}) {
  const router = useRouter();
  const { fila } = useDB();
  const [legacySeed, setLegacySeed] = useState<
    Partial<import("@/lib/recepcao/types").VeiculoForm> | undefined
  >();
  const [panel, setPanel] = useState<PainelRecepcao | null>(null);
  const [error, setError] = useState("");
  const [setup, setSetup] = useState(false);
  const [mode, setMode] = useState<"placa" | "cliente">("placa");
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<ResultadoBusca[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<VeiculoDetalhe | null>(null);
  const [opening, setOpening] = useState(false);
  const [editor, setEditor] = useState<
    "new" | "edit" | "visit" | "service" | null
  >(null);
  const [view, setView] = useState<
    "recepcao" | "oficina" | "lembretes" | "retornos"
  >("recepcao");
  const sequence = useRef(0);
  const openingSequence = useRef(0);

  const initialize = useCallback(async () => {
    setError("");
    try {
      const data = await receptionApi.panel();
      setPanel(data);
      setSetup(false);
    } catch (error) {
      setSetup(error instanceof ReceptionSetupError);
      setError(
        error instanceof Error
          ? error.message
          : "Não foi possível carregar a recepção.",
      );
    }
  }, []);
  useEffect(() => {
    let mounted = true;
    receptionApi
      .panel()
      .then((data) => {
        if (mounted) {
          setPanel(data);
          void receptionApi.cleanupDeletedVehicleFiles().catch(() => {
            // Uma falha mantém os arquivos na lista para a próxima tentativa.
          });
        }
      })
      .catch((error) => {
        if (mounted) {
          setSetup(error instanceof ReceptionSetupError);
          setError(
            error instanceof Error
              ? error.message
              : "Não foi possível carregar a recepção.",
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, []);
  useEffect(() => {
    if (!initialVehicleId) return;
    let mounted = true;
    receptionApi
      .detail(initialVehicleId)
      .then((data) => {
        if (mounted) setSelected(data);
      })
      .catch((error) => {
        if (mounted)
          toast.error(
            error instanceof Error ? error.message : "Veículo não encontrado.",
          );
      });
    return () => {
      mounted = false;
    };
  }, [initialVehicleId]);

  const search = useCallback(
    async (value: string, searchMode: "placa" | "cliente") => {
      const request = ++sequence.current;
      setSearching(true);
      setError("");
      try {
        const data = await receptionApi.search(value, searchMode);
        if (request === sequence.current) setResults(data);
      } catch (error) {
        if (request === sequence.current)
          setError(
            error instanceof Error ? error.message : "Não foi possível buscar.",
          );
      } finally {
        if (request === sequence.current) setSearching(false);
      }
    },
    [],
  );
  useEffect(() => {
    if (!panel || selected || mode !== "placa" || !validPlate(term)) return;
    const timer = setTimeout(() => void search(term, mode), 350);
    return () => clearTimeout(timer);
  }, [term, mode, panel, selected, search]);

  function changeTerm(value: string) {
    sequence.current++;
    setSearching(false);
    setResults(null);
    setTerm(mode === "placa" ? normalizePlate(value).slice(0, 7) : value);
  }
  async function openVehicle(id: string) {
    const request = ++openingSequence.current;
    setOpening(true);
    try {
      const data = await receptionApi.detail(id);
      if (request === openingSequence.current) {
        setSelected(data);
        setView("recepcao");
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível abrir o veículo.",
      );
    } finally {
      if (request === openingSequence.current) setOpening(false);
    }
  }
  async function refresh(id = selected?.id) {
    const [data, vehicle] = await Promise.all([
      receptionApi.panel(),
      id ? receptionApi.detail(id) : Promise.resolve(null),
    ]);
    setPanel(data);
    if (vehicle) {
      setSelected(vehicle);
      setResults(
        (current) =>
          current?.map((result) =>
            result.id === vehicle.id
              ? { ...result, ultima_visita: vehicle.visitas[0] ?? null }
              : result,
          ) ?? null,
      );
    }
  }
  async function savedVehicle(id: string, registerService = false) {
    await refresh(id);
    setEditor(registerService ? "service" : null);
    toast.success("Cadastro salvo.");
  }
  async function savedVisit() {
    await refresh();
    setEditor(null);
    toast.success(
      editor === "service"
        ? "Serviço realizado salvo no histórico."
        : "Visita registrada no histórico.",
    );
  }
  function backToSearch() {
    setSelected(null);
    if (initialVehicleId)
      router.replace("/admin/dashboard/recepcao", { scroll: false });
  }
  function vehicleDeleted(id: string) {
    openingSequence.current++;
    sequence.current++;
    setSearching(false);
    setOpening(false);
    setResults(
      (current) => current?.filter((result) => result.id !== id) ?? null,
    );
    setPanel(
      (current) =>
        current && {
          ...current,
          total_veiculos: Math.max(0, current.total_veiculos - 1),
          ativos: current.ativos.filter((visit) => visit.veiculo_id !== id),
          lembretes: current.lembretes.filter(
            (reminder) => reminder.veiculo_id !== id,
          ),
          retornos: current.retornos.filter((vehicle) => vehicle.id !== id),
        },
    );
    backToSearch();
    void initialize();
  }
  async function markContact(id: string) {
    try {
      await receptionApi.contact(id);
      await refresh();
      toast.success("Contato registrado.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível registrar o contato.",
      );
    }
  }
  const legacy =
    mode === "placa" && validPlate(term)
      ? fila
          .filter((item) => normalizePlate(item.placa) === normalizePlate(term))
          .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
      : undefined;
  const due =
    panel?.lembretes.filter((item) =>
      reminderDue(item.data_prevista, item.km_previsto, item.ultimo_km),
    ) ?? [];
  return (
    <div className={styles.root}>
      {setup ? (
        <section className={styles.setup} role="alert">
          <TriangleAlert size={28} />
          <h2>Ative o banco da recepção</h2>
          <p>
            A migração da nova página precisa ser aplicada ao projeto Supabase.
          </p>
          <code>db/migrations/20261206_recepcao.sql</code>
          <Button onClick={() => void initialize()}>
            <RefreshCw /> Verificar instalação
          </Button>
        </section>
      ) : !panel ? (
        <div className={styles.empty} role="status">
          {error ? (
            <>
              <TriangleAlert />
              <p>{error}</p>
              <Button variant="outline" onClick={() => void initialize()}>
                Tentar novamente
              </Button>
            </>
          ) : (
            <>
              <Loader2 className="animate-spin" />
              <p>Carregando recepção…</p>
            </>
          )}
        </div>
      ) : (
        <>
          {selected ? (
            <VehicleDetail
              vehicle={selected}
              onEdit={() => setEditor("edit")}
              onVisit={() => setEditor("visit")}
              onService={() => setEditor("service")}
              onChanged={refresh}
              onBack={backToSearch}
              onDeleted={() => vehicleDeleted(selected.id)}
            />
          ) : (
            <>
              <div className={styles.toolbar}>
                <div
                  className={styles.tabs}
                  role="group"
                  aria-label="Áreas da recepção"
                >
                  {(
                    [
                      ["recepcao", "Atender", null],
                      ["oficina", "Na oficina", panel.ativos.length],
                      ["lembretes", "Lembretes", due.length],
                      ["retornos", "Retornos", panel.retornos.length],
                    ] as const
                  ).map(([key, label, count]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={view === key}
                      onClick={() => setView(key)}
                    >
                      {label}
                      {count !== null && <span>{count}</span>}
                    </button>
                  ))}
                </div>
                <Button
                  onClick={() => {
                    setLegacySeed(undefined);
                    setEditor("new");
                  }}
                >
                  <Plus /> Novo veículo
                </Button>
              </div>
              {view === "recepcao" && (
                <>
                  <section className={styles.searchPanel}>
                    <div className={styles.searchHeading}>
                      <div className={styles.vehicleIcon}>
                        <CarFront size={26} />
                      </div>
                      <div>
                        <p className={styles.eyebrow}>Recepção rápida</p>
                        <h2>Quem chegou à oficina?</h2>
                        <p>
                          Comece pela placa para encontrar o veículo e suas
                          últimas visitas.
                        </p>
                      </div>
                    </div>
                    <div className={styles.mode}>
                      <button
                        type="button"
                        aria-pressed={mode === "placa"}
                        onClick={() => {
                          setMode("placa");
                          changeTerm("");
                        }}
                      >
                        Placa
                      </button>
                      <button
                        type="button"
                        aria-pressed={mode === "cliente"}
                        onClick={() => {
                          setMode("cliente");
                          changeTerm("");
                        }}
                      >
                        Telefone ou nome
                      </button>
                    </div>
                    <form
                      className={styles.searchBox}
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (term.trim().length >= 3) void search(term, mode);
                      }}
                    >
                      <label
                        htmlFor="reception-search"
                        className={styles.srOnly}
                      >
                        {mode === "placa"
                          ? "Placa do veículo"
                          : "Telefone ou nome do cliente"}
                      </label>
                      <Search size={22} aria-hidden="true" />
                      <Input
                        id="reception-search"
                        type="text"
                        inputMode={mode === "placa" ? "text" : "search"}
                        enterKeyHint="search"
                        autoCapitalize={
                          mode === "placa" ? "characters" : "words"
                        }
                        autoComplete="off"
                        spellCheck={false}
                        className={mode === "placa" ? styles.plateInput : ""}
                        maxLength={mode === "placa" ? 8 : 100}
                        value={term}
                        onChange={(event) => changeTerm(event.target.value)}
                        placeholder={
                          mode === "placa"
                            ? "ABC1D23"
                            : "Nome ou telefone com DDD"
                        }
                      />
                      <Button
                        type="submit"
                        aria-label="Buscar veículo"
                        disabled={searching || term.trim().length < 3}
                      >
                        {searching ? (
                          <Loader2 className="animate-spin" />
                        ) : (
                          <ArrowUpRight />
                        )}
                        <span>Buscar</span>
                      </Button>
                    </form>
                    <div className={styles.captureRow}>
                      <PhotoReader
                        kind="placa"
                        onRead={(value) => {
                          sequence.current++;
                          setSearching(false);
                          setMode("placa");
                          setTerm(value);
                          setResults(null);
                        }}
                      />
                      <PhotoReader
                        kind="qr"
                        onRead={(id) => void openVehicle(id)}
                      />
                    </div>
                  </section>
                  {searching && (
                    <p className={styles.hint} role="status">
                      Buscando no cadastro…
                    </p>
                  )}
                  {error && (
                    <p className={styles.error} role="alert">
                      {error}
                    </p>
                  )}
                  {opening && (
                    <p role="status" className={styles.hint}>
                      Abrindo histórico…
                    </p>
                  )}
                  {results && !searching && (
                    <div className={styles.results} aria-live="polite">
                      {results.length === 0 ? (
                        <div className={styles.empty}>
                          <Search size={28} />
                          <h3>Cadastro não encontrado</h3>
                          <p>
                            Busque pelo telefone ou nome do cliente, ou faça o
                            cadastro rápido.
                          </p>
                          {legacy && (
                            <div className={styles.item}>
                              <strong>
                                Encontrado na fila anterior · {legacy.modelo}
                              </strong>
                              <p>
                                {legacy.cliente_nome} · {legacy.telefone}
                              </p>
                              <Button
                                variant="outline"
                                onClick={() => {
                                  setLegacySeed({
                                    placa: normalizePlate(legacy.placa),
                                    modelo: legacy.modelo,
                                    nome: legacy.cliente_nome,
                                    telefone: legacy.telefone,
                                  });
                                  setEditor("new");
                                }}
                              >
                                Aproveitar dados anteriores
                              </Button>
                            </div>
                          )}
                          <Button
                            onClick={() => {
                              setLegacySeed(undefined);
                              setEditor("new");
                            }}
                          >
                            <Plus /> Cadastrar veículo
                          </Button>
                        </div>
                      ) : (
                        <>
                          <p className={styles.hint}>
                            {results.length === 30
                              ? "Até 30 resultados. Refine a busca para encontrar outros veículos."
                              : results.length +
                                " veículo(s) encontrado(s). Confira antes de continuar."}
                          </p>
                          {results.map((vehicle) => (
                            <article key={vehicle.id} className={styles.result}>
                              {vehicle.correspondencia === "parecida" &&
                                mode === "placa" && (
                                  <p className={styles.alertText}>
                                    Você quis dizer {vehicle.placa}?
                                  </p>
                                )}
                              {vehicle.correspondencia === "anterior" &&
                                mode === "placa" && (
                                  <p className={styles.alertText}>
                                    Encontrado pela placa anterior. A placa
                                    atual é {vehicle.placa}.
                                  </p>
                                )}
                              <div className={styles.sectionHeading}>
                                <div>
                                  <span className={styles.plateBadge}>
                                    {vehicle.placa}
                                  </span>
                                  <h3>
                                    {vehicle.modelo}
                                    {vehicle.cor && " · " + vehicle.cor}
                                  </h3>
                                </div>
                                <CarFront size={26} className="text-primary" />
                              </div>
                              <p>
                                {vehicle.cliente?.nome || "Nome não informado"}
                                {vehicle.cliente?.telefone &&
                                  " · " + vehicle.cliente.telefone}
                              </p>
                              <div className={styles.lastVisit}>
                                <Clock3 size={17} />
                                <span>
                                  {vehicle.ultima_visita
                                    ? `Última visita em ${displayDate(vehicle.ultima_visita.data)} · ${kmLabel(vehicle.ultima_visita.km)}`
                                    : "Primeiro atendimento no histórico"}
                                  {vehicle.ultima_visita &&
                                    vehicle.ultima_visita.itens.length > 0 && (
                                      <small>
                                        {vehicle.ultima_visita.itens
                                          .map((item) => item.descricao)
                                          .join(" · ")}
                                      </small>
                                    )}
                                </span>
                              </div>
                              <Button
                                disabled={opening}
                                onClick={() => void openVehicle(vehicle.id)}
                              >
                                É este veículo <ArrowUpRight />
                              </Button>
                            </article>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                  {results === null && !searching && (
                    <div className={styles.searchTip}>
                      <Clock3 size={22} className="shrink-0 text-primary" />
                      <div>
                        <strong>
                          {panel.total_veiculos} veículo
                          {panel.total_veiculos === 1 ? "" : "s"} no cadastro
                        </strong>
                        <p>
                          A placa encontra o carro. O histórico acompanha o ID
                          do veículo em cada retorno.
                        </p>
                      </div>
                    </div>
                  )}
                </>
              )}
              {view === "oficina" && (
                <section className={styles.panel}>
                  <h2>Atendimentos abertos</h2>
                  <p className={styles.hint}>
                    Ordens de serviço registradas na recepção.
                  </p>
                  {panel.ativos.length === 0 ? (
                    <div className={styles.empty}>
                      <Wrench size={28} />
                      <p>Nenhum atendimento aberto.</p>
                    </div>
                  ) : (
                    <div className={styles.cards}>
                      {panel.ativos.map((visit) => (
                        <button
                          type="button"
                          key={visit.id}
                          className={styles.workCard}
                          onClick={() => void openVehicle(visit.veiculo_id)}
                        >
                          <span
                            className={styles.status}
                            data-status={visit.status}
                          >
                            {OS_STATUS[visit.status]}
                          </span>
                          <strong>
                            {visit.veiculo.placa} · {visit.veiculo.modelo}
                          </strong>
                          <span>
                            {visit.cliente?.nome || "Nome não informado"}
                          </span>
                          <small>
                            Entrada {displayDate(visit.data)} ·{" "}
                            {kmLabel(visit.km)}
                          </small>
                          <span className={styles.textButton}>
                            Abrir atendimento <ArrowUpRight size={16} />
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              )}
              {view === "lembretes" && (
                <section className={styles.panel}>
                  <h2>Próximos retornos</h2>
                  <p className={styles.hint}>
                    O WhatsApp abre uma mensagem para você revisar. Marque o
                    contato depois de conversar com o cliente.
                  </p>
                  {panel.lembretes.length === 0 && (
                    <div className={styles.empty}>
                      <Clock3 size={28} />
                      <p>Nenhum lembrete pendente.</p>
                    </div>
                  )}
                  {panel.lembretes.map((item) => {
                    const contact = whatsappUrl(
                      item.cliente?.telefone ?? null,
                      item.cliente?.consentimento_whatsapp ?? false,
                      `Olá${item.cliente?.nome ? ", " + item.cliente.nome : ""}! Aqui é da Shellton Auto Mecânica. Podemos combinar o retorno para ${item.tipo.toLowerCase()} do seu ${item.veiculo.modelo}?`,
                    );
                    return (
                      <article key={item.id} className={styles.reminderCard}>
                        <div className={styles.sectionHeading}>
                          <strong>{item.tipo}</strong>
                          {reminderDue(
                            item.data_prevista,
                            item.km_previsto,
                            item.ultimo_km,
                          ) && (
                            <span
                              className={styles.status}
                              data-status="aguardando_peca"
                            >
                              Prazo atingido
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          className={styles.textButton}
                          onClick={() => void openVehicle(item.veiculo_id)}
                        >
                          {item.veiculo.placa} · {item.veiculo.modelo}
                          <ArrowUpRight size={16} />
                        </button>
                        <p>{item.cliente?.nome || "Nome não informado"}</p>
                        <p className={styles.hint}>
                          {item.data_prevista
                            ? displayDate(item.data_prevista)
                            : "Prazo por km"}
                          {item.km_previsto !== null &&
                            " · " + kmLabel(item.km_previsto)}
                        </p>
                        <div className={styles.actions}>
                          {contact ? (
                            <>
                              <a
                                className={styles.contact}
                                href={contact}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <MessageCircle size={17} /> Abrir WhatsApp
                              </a>
                              <Button
                                variant="outline"
                                onClick={() => void markContact(item.id)}
                              >
                                <CheckCheck /> Marcar contato realizado
                              </Button>
                            </>
                          ) : (
                            <p className={styles.hint}>
                              Atualize o telefone e registre o consentimento do
                              cliente para contato.
                            </p>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </section>
              )}
              {view === "retornos" && (
                <section className={styles.panel}>
                  <h2>Clientes com retorno a acompanhar</h2>
                  <p className={styles.hint}>
                    Veículos com última visita há mais de seis meses e sem
                    atendimento aberto.
                  </p>
                  {panel.retornos.length === 0 && (
                    <div className={styles.empty}>
                      <Clock3 size={28} />
                      <p>Nenhum veículo nessa condição.</p>
                    </div>
                  )}
                  {panel.retornos.map((vehicle) => (
                    <article className={styles.reminderCard} key={vehicle.id}>
                      <div className={styles.sectionHeading}>
                        <div>
                          <strong>
                            {vehicle.modelo} · {vehicle.placa}
                          </strong>
                          <p>{vehicle.cliente?.nome || "Nome não informado"}</p>
                          <small>
                            Última visita {displayDate(vehicle.ultima_data)}
                          </small>
                        </div>
                        <Button
                          variant="outline"
                          onClick={() => void openVehicle(vehicle.id)}
                        >
                          Ver histórico <ArrowUpRight />
                        </Button>
                      </div>
                    </article>
                  ))}
                </section>
              )}
            </>
          )}
          {editor === "new" && (
            <VehicleEditor
              seed={legacySeed}
              plate={mode === "placa" && validPlate(term) ? term : ""}
              onClose={() => setEditor(null)}
              onSaved={savedVehicle}
            />
          )}
          {editor === "edit" && selected && (
            <VehicleEditor
              vehicle={selected}
              onClose={() => setEditor(null)}
              onSaved={savedVehicle}
            />
          )}
          {(editor === "visit" || editor === "service") && selected && (
            <VisitEditor
              key={editor}
              vehicle={selected}
              completedService={editor === "service"}
              onClose={() => setEditor(null)}
              onSaved={savedVisit}
            />
          )}
        </>
      )}
    </div>
  );
}
