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
