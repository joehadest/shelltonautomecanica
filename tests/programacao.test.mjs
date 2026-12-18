import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { PGlite } from "@electric-sql/pglite";
import ts from "typescript";

function loadTs(relPath, mocks = {}) {
  const source = readFileSync(new URL(relPath, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const context = {
    exports: {},
    Date,
    Intl,
    URL,
    encodeURIComponent,
    require: (name) => {
      if (name in mocks) return mocks[name];
      throw new Error(`Unexpected import: ${name}`);
    },
  };
  runInNewContext(outputText, context, { filename: relPath });
  return context.exports;
}

const masks = loadTs("../src/lib/masks.ts");
const types = loadTs("../src/lib/programacao/types.ts");
const utils = loadTs("../src/lib/programacao/utils.ts", {
  "@/lib/masks": masks,
  "./types": types,
});
const servicos = loadTs("../src/lib/recepcao/servicos.ts");
const syncHelpers = loadTs("../src/lib/programacao/sync-helpers.ts", {
  "@/lib/recepcao/servicos": servicos,
  "./types": types,
  "./utils": utils,
});

test("cálculos de semana, ordenação diária, busca e link de WhatsApp", () => {
  // 2026-12-13 é domingo -> segunda-feira da semana é 2026-12-07
  assert.equal(utils.startOfWeekMonday("2026-12-13"), "2026-12-07");
  // 2026-12-16 é quarta -> segunda-feira é 2026-12-14
  assert.equal(utils.startOfWeekMonday("2026-12-16"), "2026-12-14");

  const days = utils.getWeekDays("2026-12-14", "2026-12-16");
  assert.equal(days.length, 6);
  assert.equal(days[0].iso, "2026-12-14");
  assert.equal(days[5].iso, "2026-12-19");
  assert.equal(days[2].isToday, true);
  assert.equal(days[0].isPast, true);
  assert.equal(days[3].isPast, false);

  assert.equal(
    utils.getWeekContextLabel("2026-12-14", "2026-12-16"),
    "Esta semana",
  );
  assert.equal(
    utils.getWeekContextLabel("2026-12-21", "2026-12-16"),
    "Próxima semana",
  );
  assert.equal(
    utils.getWeekContextLabel("2026-12-07", "2026-12-16"),
    "Semana anterior",
  );

  // Ordenação: horário/manhã -> tarde -> dia_todo -> cancelado por último
  const sorted = utils.sortDayItems([
    {
      id: "1",
      turno: "dia_todo",
      horario: null,
      status: "agendado",
      created_at: "2026-12-10T10:00:00Z",
    },
    {
      id: "2",
      turno: "manha",
      horario: null,
      status: "cancelado",
      created_at: "2026-12-10T08:00:00Z",
    },
    {
      id: "3",
      turno: "tarde",
      horario: null,
      status: "confirmado",
      created_at: "2026-12-10T09:00:00Z",
    },
    {
      id: "4",
      turno: "horario",
      horario: "07:45",
      status: "agendado",
      created_at: "2026-12-10T11:00:00Z",
    },
  ]);
  assert.deepEqual(
    Array.from(sorted, (x) => x.id),
    ["4", "3", "1", "2"],
  );

  // Busca sem acento e sem hífen na placa
  const sample = {
    id: "abc",
    data_prevista: "2026-12-15",
    turno: "manha",
    horario: null,
    veiculo: "Civic 2018 Prata",
    placa: "ABC-1234",
    cliente_nome: "João da Conceição",
    telefone: "11988887777",
    servico: "Troca de correia dentada e revisão de freios",
    status: "agendado",
    created_at: "2026-12-13T10:00:00Z",
    updated_at: "2026-12-13T10:00:00Z",
  };
  assert.equal(utils.matchesProgramacaoSearch(sample, "joao conceicao"), true);
  assert.equal(utils.matchesProgramacaoSearch(sample, "abc1234"), true);
  assert.equal(utils.matchesProgramacaoSearch(sample, "civic"), true);
  assert.equal(utils.matchesProgramacaoSearch(sample, "onix"), false);

  // WhatsApp
  const wa = utils.buildWhatsappUrl(sample);
  assert.ok(wa && wa.startsWith("https://wa.me/5511988887777?text="));
  assert.ok(decodeURIComponent(wa).includes("Civic 2018 Prata"));
  assert.equal(utils.buildWhatsappUrl({ ...sample, telefone: null }), null);

  // Veículo da Recepção e composição de serviços selecionados
  assert.equal(
    utils.formatKnownVehicleLabel({
      marca: "Honda",
      modelo: "Civic EXL",
      ano: 2018,
      cor: "Prata",
    }),
    "Honda Civic EXL · 2018 · Prata",
  );
  assert.equal(
    utils.formatKnownVehicleLabel({
      marca: "Honda",
      modelo: "Honda Civic",
      ano: null,
      cor: null,
    }),
    "Honda Civic",
  );
  assert.equal(
    utils.composeServiceSummary(["Troca de óleo", "Pastilhas de freio"], ""),
    "Troca de óleo + Pastilhas de freio",
  );
  assert.equal(
    utils.composeServiceSummary(
      ["Troca de óleo"],
      "Cliente traz filtro",
    ),
    "Troca de óleo — Cliente traz filtro",
  );
  assert.equal(
    utils.composeServiceSummary([], "Barulho na suspensão"),
    "Barulho na suspensão",
  );
});

test("migration SQL da programação semanal é idempotente e aplica RLS corretamente", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key);
      insert into auth.users values('00000000-0000-4000-8000-000000000001');
      create function auth.uid() returns uuid language sql as
        'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      grant usage on schema auth to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;
    `);

    const migration = readFileSync(
      new URL(
        "../db/migrations/20261213_programacao_semanal.sql",
        import.meta.url,
      ),
      "utf8",
    );
    // Executa duas vezes para garantir idempotência
    await db.exec(migration);
    await db.exec(migration);

    // Operador autorizado cria, edita, remarca e exclui
    async function asUser(role, sub, fn) {
      return db.transaction(async (tx) => {
        await tx.exec(`set local role ${role};`);
        if (sub) {
          await tx.exec(`set local "request.jwt.claim.sub" = '${sub}';`);
        }
        return fn(tx);
      });
    }

    const adminId = "00000000-0000-4000-8000-000000000001";
    const strangerId = "00000000-0000-4000-8000-000000000099";

    const inserted = await asUser("authenticated", adminId, (tx) =>
      tx.query(
        `insert into public.oficina_programacao
          (data_prevista, turno, horario, veiculo, placa, cliente_nome, telefone, servico, status)
        values
          ('2026-12-14', 'horario', '08:30', 'Civic 2018 Prata', 'ABC-1234', 'Carlos Silva', '11988887777', 'Troca de correia', 'agendado')
        returning id, status, updated_at;`,
      ),
    );
    assert.equal(inserted.rows.length, 1);
    const createdId = inserted.rows[0].id;

    // Usuário autenticado NÃO listado em oficina_operadores não enxerga nada e não pode inserir
    const strangerSelect = await asUser("authenticated", strangerId, (tx) =>
      tx.query("select id from public.oficina_programacao;"),
    );
    assert.equal(strangerSelect.rows.length, 0);

    await assert.rejects(() =>
      asUser("authenticated", strangerId, (tx) =>
        tx.query(
          `insert into public.oficina_programacao (data_prevista, veiculo, cliente_nome, servico)
           values ('2026-12-15', 'Gol', 'Teste', 'Revisão');`,
        ),
      ),
    );

    // Anon não tem permissão na tabela
    await assert.rejects(() =>
      asUser("anon", null, (tx) =>
        tx.query("select * from public.oficina_programacao;"),
      ),
    );

    // Operador autorizado consegue remarcar e alterar status
    const updated = await asUser("authenticated", adminId, (tx) =>
      tx.query(
        `update public.oficina_programacao
         set data_prevista = '2026-12-21', status = 'confirmado'
         where id = $1
         returning data_prevista::text as data_prevista, status;`,
        [createdId],
      ),
    );
    assert.equal(updated.rows[0].data_prevista, "2026-12-21");
    assert.equal(updated.rows[0].status, "confirmado");

    // CHECK constraint rejeita status inválido
    await assert.rejects(() =>
      asUser("authenticated", adminId, (tx) =>
        tx.query(
          "update public.oficina_programacao set status = 'invalido' where id = $1;",
          [createdId],
        ),
      ),
    );

    // Operador autorizado consegue excluir
    const deleted = await asUser("authenticated", adminId, (tx) =>
      tx.query(
        "delete from public.oficina_programacao where id = $1 returning id;",
        [createdId],
      ),
    );
    assert.equal(deleted.rows.length, 1);
  } finally {
    await db.close();
  }
});

test("helpers de sincronização bidirecional Recepção <-> Programação Semanal", () => {
  // 1. Conversão de serviços agendados para itens editáveis da OS
  const parsed = syncHelpers.parseScheduledServicesToItems(
    "Troca de óleo e filtro + Pastilhas de freio — Cliente traz o filtro",
  );
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].tipo, "servico");
  assert.ok(parsed[0].descricao.length > 0);
  assert.equal(parsed[2].descricao, "Cliente traz o filtro");

  const emptyParsed = syncHelpers.parseScheduledServicesToItems("   ");
  assert.equal(emptyParsed.length, 1);

  // 2. Correspondência de agendamento ativo ao dar entrada na Recepção
  const baseItems = [
    {
      id: "p1",
      data_prevista: "2026-12-14",
      turno: "manha",
      horario: null,
      veiculo: "Honda Fit",
      placa: "MXS-0C68",
      cliente_nome: "Michell",
      telefone: "11999990000",
      servico: "Troca de óleo",
      status: "confirmado",
      veiculo_id: null,
      os_id: null,
      created_at: "2026-12-10T10:00:00Z",
      updated_at: "2026-12-10T10:00:00Z",
    },
    {
      id: "p2",
      data_prevista: "2026-12-28",
      turno: "tarde",
      horario: null,
      veiculo: "Honda Fit",
      placa: "MXS-0C68",
      cliente_nome: "Michell",
      telefone: null,
      servico: "Revisão",
      status: "agendado",
      veiculo_id: null,
      os_id: null,
      created_at: "2026-12-11T10:00:00Z",
      updated_at: "2026-12-11T10:00:00Z",
    },
  ];
  const matched = syncHelpers.findMatchingProgramacaoForVisit(baseItems, {
    veiculoId: "veh-1",
    placa: "MXS0C68",
    visitDate: "2026-12-14",
  });
  assert.equal(matched?.id, "p1");

  // 3. Montagem de card na Programação a partir de entrada avulsa na Recepção (mesmo sem nome do cliente)
  const createdInput = syncHelpers.buildProgramacaoInputFromVisit({
    veiculo: {
      id: "veh-2",
      placa: "ABC1D23",
      modelo: "Gol 1.6",
      marca: "Volkswagen",
      ano: 2020,
      cor: "Branco",
      cliente: { nome: null, telefone: null, anonimizado_em: null },
    },
    osId: "os-2",
    visitDate: "2026-12-14",
    status: "na_oficina",
    itemDescriptions: ["Revisão de freios", "Alinhamento"],
  });
  assert.equal(createdInput.cliente_nome, "Cliente na oficina");
  assert.equal(createdInput.status, "na_oficina");
  assert.equal(createdInput.veiculo_id, "veh-2");
  assert.equal(createdInput.os_id, "os-2");
  assert.equal(createdInput.servico, "Revisão de freios + Alinhamento");

  // 4. Mescla de serviços sem duplicação (ignorando acentos/maiúsculas)
  assert.equal(
    syncHelpers.mergeServiceText("Troca de óleo", [
      "troca de oleo",
      "Pastilhas de freio",
    ]),
    "Troca de óleo + Pastilhas de freio",
  );

  // 5. Ordenação de veículos previstos na Recepção (Hoje primeiro)
  const arrivals = syncHelpers.filterUpcomingScheduledArrivals(
    [
      { ...baseItems[0], id: "future", data_prevista: "2026-12-16" },
      { ...baseItems[0], id: "today", data_prevista: "2026-12-14" },
      { ...baseItems[0], id: "in-shop", data_prevista: "2026-12-14", status: "na_oficina" },
    ],
    "2026-12-14",
  );
  assert.deepEqual(
    arrivals.map((x) => x.id),
    ["today", "future"],
  );
});

test("migration 20261214 sincroniza status da OS com Programação e preserva histórico em exclusões", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key);
      insert into auth.users values('00000000-0000-4000-8000-000000000001');
      create function auth.uid() returns uuid language sql as
        'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      grant usage on schema auth to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;
      create schema storage;
      create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
      create function storage.foldername(text) returns text[] language sql as 'select string_to_array($1,''/'')';
    `);

    const migrations = [
      "../db/migrations/20261206_recepcao.sql",
      "../db/migrations/20261208_excluir_servico.sql",
      "../db/migrations/20261208_excluir_veiculo.sql",
      "../db/migrations/20261209_controle_recepcao.sql",
      "../db/migrations/20261211_gerenciar_entradas.sql",
      "../db/migrations/20261213_programacao_semanal.sql",
      "../db/migrations/20261214_sincronizar_recepcao_programacao.sql",
      // Executa 20261214 duas vezes para validar idempotência
      "../db/migrations/20261214_sincronizar_recepcao_programacao.sql",
    ];
    for (const file of migrations) {
      await db.exec(readFileSync(new URL(file, import.meta.url), "utf8"));
    }

    const adminId = "00000000-0000-4000-8000-000000000001";
    async function asAdmin(fn) {
      return db.transaction(async (tx) => {
        await tx.exec("set local role authenticated;");
        await tx.exec(`set local "request.jwt.claim.sub" = '${adminId}';`);
        return fn(tx);
      });
    }

    // Cria veículo e OS aberta na Recepção
    const vehicleRes = await asAdmin((tx) =>
      tx.query("select public.oficina_salvar_veiculo($1::jsonb) as id;", [
        JSON.stringify({
          placa: "ABC1D23",
          modelo: "Civic 2020",
          nome: "Carlos",
          telefone: "11988887777",
        }),
      ]),
    );
    const vehicleId = vehicleRes.rows[0].id;
    const osId = "11111111-1111-4111-8111-111111111111";

    await asAdmin((tx) =>
      tx.query("select public.oficina_criar_os($1::jsonb);", [
        JSON.stringify({
          id: osId,
          veiculo_id: vehicleId,
          data: "2026-12-14T12:00:00-03:00",
          status: "na_oficina",
          itens: [
            {
              tipo: "servico",
              descricao: "Troca de correia",
              valor: 350,
              garantia_dias: 90,
            },
          ],
        }),
      ]),
    );

    // Vincula card na Programação Semanal ao veículo e à OS
    const progRes = await asAdmin((tx) =>
      tx.query(
        `insert into public.oficina_programacao
          (data_prevista, turno, veiculo, placa, cliente_nome, servico, status, veiculo_id, os_id)
        values
          ('2026-12-14', 'manha', 'Civic 2020', 'ABC1D23', 'Carlos', 'Troca de correia', 'na_oficina', $1, $2)
        returning id, status;`,
        [vehicleId, osId],
      ),
    );
    const progId = progRes.rows[0].id;

    // Índice único parcial impede vincular um segundo card à mesma OS
    await assert.rejects(() =>
      asAdmin((tx) =>
        tx.query(
          `insert into public.oficina_programacao
            (data_prevista, turno, veiculo, cliente_nome, servico, status, veiculo_id, os_id)
          values
            ('2026-12-14', 'tarde', 'Civic 2020', 'Carlos', 'Duplicado', 'na_oficina', $1, $2);`,
          [vehicleId, osId],
        ),
      ),
    );

    // Gatilho: registrar saída (entregue) na Recepção conclui automaticamente a Programação Semanal
    await asAdmin((tx) =>
      tx.query("select public.oficina_status_os($1::uuid, 'entregue');", [
        osId,
      ]),
    );
    const synced = await asAdmin((tx) =>
      tx.query(
        "select status, veiculo_id, os_id from public.oficina_programacao where id = $1;",
        [progId],
      ),
    );
    assert.equal(synced.rows[0].status, "concluido");

    // Excluir veículo na Recepção não falha e preserva o registro semanal com vínculos nulos (on delete set null)
    const vehRow = await asAdmin((tx) =>
      tx.query("select updated_at from public.oficina_veiculos where id = $1;", [
        vehicleId,
      ]),
    );
    await asAdmin((tx) =>
      tx.query(
        "select public.oficina_excluir_veiculo($1::uuid, $2::timestamptz);",
        [vehicleId, vehRow.rows[0].updated_at],
      ),
    );
    const afterDelete = await asAdmin((tx) =>
      tx.query(
        "select status, veiculo_id, os_id from public.oficina_programacao where id = $1;",
        [progId],
      ),
    );
    assert.equal(afterDelete.rows.length, 1);
    assert.equal(afterDelete.rows[0].veiculo_id, null);
    assert.equal(afterDelete.rows[0].os_id, null);
  } finally {
    await db.close();
  }
});
