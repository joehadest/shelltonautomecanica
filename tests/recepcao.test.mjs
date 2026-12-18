import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { PGlite } from "@electric-sql/pglite";
import ts from "typescript";

const source = readFileSync(
  new URL("../src/lib/recepcao/utils.ts", import.meta.url),
  "utf8",
);
const context = { exports: {}, URL, Date };
runInNewContext(
  ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText,
  context,
);
const utils = context.exports;

const servicosSource = readFileSync(
  new URL("../src/lib/recepcao/servicos.ts", import.meta.url),
  "utf8",
);
const servicosContext = { exports: {} };
runInNewContext(
  ts.transpileModule(servicosSource, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText,
  servicosContext,
);
const servicos = servicosContext.exports;

const masksSource = readFileSync(
  new URL("../src/lib/masks.ts", import.meta.url),
  "utf8",
);
const masksContext = { exports: {} };
runInNewContext(
  ts.transpileModule(masksSource, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText,
  masksContext,
);
const masks = masksContext.exports;

const trocasSource = readFileSync(
  new URL("../src/lib/recepcao/trocas.ts", import.meta.url),
  "utf8",
);
const trocasContext = { exports: {} };
runInNewContext(
  ts.transpileModule(trocasSource, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText,
  trocasContext,
);
const trocas = trocasContext.exports;

test("plate/VIN normalization and OCR candidates preserve both plate formats", () => {
  assert.equal(utils.normalizePlate("abc-1234"), "ABC1234");
  assert.equal(utils.normalizePlate(" abc-1d23 "), "ABC1D23");
  assert.ok(utils.validPlate("ABC1234"));
  assert.ok(utils.validPlate("ABC1D23"));
  assert.equal(utils.validPlate("ABC123"), false);
  assert.ok(utils.validVin("9bwzzz377vt004251"));
  assert.equal(utils.validVin("9BWZZZ377VT00425I"), false);
  assert.equal(utils.extractPlate("PLACA ABC-1234 BRASIL"), "ABC1234");
  assert.equal(utils.extractVin("VIN 9BWZZZ377VT004251"), "9BWZZZ377VT004251");
});

test("a reminder becomes due at either threshold and QR links stay on the admin route", () => {
  assert.ok(utils.reminderDue("2026-12-01", 60000, 50000, "2026-12-06"));
  assert.ok(utils.reminderDue("2027-01-01", 50000, 50000, "2026-12-06"));
  assert.equal(
    utils.reminderDue("2027-01-01", 60000, null, "2026-12-06"),
    false,
  );
  const id = randomUUID();
  const path = "/admin/dashboard/recepcao?veiculo=" + id;
  assert.equal(
    utils.readVehicleQr("https://oficina.test" + path, "https://oficina.test"),
    id,
  );
  assert.equal(
    utils.readVehicleQr("https://outro.test" + path, "https://oficina.test"),
    null,
  );
  assert.equal(
    utils.readVehicleQr(
      "https://oficina.test/?veiculo=" + id,
      "https://oficina.test",
    ),
    null,
  );
  assert.equal(utils.whatsappUrl("11999998888", false, "Oi"), null);
  assert.ok(
    utils.whatsappUrl("(11) 99999-8888", true, "Olá").includes("5511999998888"),
  );
});

test("Postgres transactions preserve identity, ownership, mileage and private access", async () => {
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
    const migration = readFileSync(
      new URL("../db/migrations/20261206_recepcao.sql", import.meta.url),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    const deleteServiceMigration = readFileSync(
      new URL("../db/migrations/20261208_excluir_servico.sql", import.meta.url),
      "utf8",
    );
    await db.exec(deleteServiceMigration);
    await db.exec(deleteServiceMigration);
    const deleteVehicleMigration = readFileSync(
      new URL("../db/migrations/20261208_excluir_veiculo.sql", import.meta.url),
      "utf8",
    );
    await db.exec(deleteVehicleMigration);
    await db.exec(deleteVehicleMigration);
    const controlMigration = readFileSync(
      new URL(
        "../db/migrations/20261209_controle_recepcao.sql",
        import.meta.url,
      ),
      "utf8",
    );
    await db.exec(controlMigration);
    await db.exec(controlMigration);
    const visitManagementMigration = readFileSync(
      new URL(
        "../db/migrations/20261211_gerenciar_entradas.sql",
        import.meta.url,
      ),
      "utf8",
    );
    await db.exec(visitManagementMigration);
    await db.exec(visitManagementMigration);
    const reminderManagementMigration = readFileSync(
      new URL(
        "../db/migrations/20261218_gerenciar_lembretes.sql",
        import.meta.url,
      ),
      "utf8",
    );
    await db.exec(reminderManagementMigration);
    await db.exec(reminderManagementMigration);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      "00000000-0000-4000-8000-000000000001",
    ]);
    await db.exec("set role authenticated");
    const rpc = async (name, args) => {
      const placeholders = args.map((_, i) => "$" + (i + 1)).join(",");
      return (
        await db.query(`select public.${name}(${placeholders}) as result`, args)
      ).rows[0].result;
    };
    // The quick service flow writes completed visits through the existing RPC.
    // Keep every description/date/km on its own visit without leaving an open OS.
    const servicedVehicle = await rpc("oficina_salvar_veiculo", [
      {
        placa: "TST1A23",
        modelo: "Veículo de teste",
        telefone: "11977776666",
      },
    ]);
    const serviceIds = [randomUUID(), randomUUID()];
    const serviceDescription =
      "Troca de óleo e filtro\nConferência dos níveis e teste final.";
    for (const [index, serviceId] of serviceIds.entries()) {
      const payload = {
        id: serviceId,
        veiculo_id: servicedVehicle,
        data: `2026-0${index + 1}-12T12:00:00Z`,
        km: 40000 + index * 10000,
        status: "entregue",
        observacoes: "Serviço realizado e conferido.",
        itens: [
          {
            tipo: "servico",
            descricao: serviceDescription,
            valor: 0,
            garantia_dias: 0,
          },
        ],
      };
      await rpc("oficina_criar_os", [payload]);
      await rpc("oficina_criar_os", [payload]);
    }
    const serviceHistory = await rpc("oficina_detalhe", [servicedVehicle]);
    assert.equal(serviceHistory.visitas.length, 2);
    assert.equal(serviceHistory.visitas[0].id, serviceIds[1]);
    assert.equal(serviceHistory.visitas[0].km, 50000);
    assert.ok(serviceHistory.visitas[0].data.startsWith("2026-02-12"));
    for (const service of serviceHistory.visitas) {
      assert.equal(service.status, "entregue");
      assert.ok(service.concluida_em);
      assert.equal(service.itens[0].descricao, serviceDescription);
      assert.equal(service.valor, 0);
    }
    const serviceSearch = await rpc("oficina_buscar", ["TST1A23", "placa"]);
    assert.equal(
      serviceSearch[0].ultima_visita.itens[0].descricao,
      serviceDescription,
    );
    assert.ok(
      !(await rpc("oficina_painel", [])).ativos.some(
        (visit) => visit.veiculo_id === servicedVehicle,
      ),
    );
    const input = {
      placa: "abc-1234",
      modelo: "Gol",
      telefone: "11999998888",
      nome: "Cliente teste A",
      chassi: "9BWZZZ377VT004251",
      consentimento_whatsapp: true,
    };
    const id = await rpc("oficina_salvar_veiculo", [input]);
    const itemId = serviceHistory.visitas[0].itens[0].id;
    assert.equal(
      await rpc("oficina_excluir_servico", [id, serviceIds[1], itemId]),
      false,
    );
    assert.equal(
      await rpc("oficina_excluir_servico", [
        servicedVehicle,
        serviceIds[0],
        itemId,
      ]),
      false,
    );
    assert.equal(
      await rpc("oficina_excluir_servico", [
        servicedVehicle,
        serviceIds[1],
        itemId,
      ]),
      true,
    );
    assert.equal(
      await rpc("oficina_excluir_servico", [
        servicedVehicle,
        serviceIds[1],
        itemId,
      ]),
      false,
    );
    const historyAfterDeletion = await rpc("oficina_detalhe", [
      servicedVehicle,
    ]);
    assert.equal(historyAfterDeletion.visitas.length, 2);
    assert.equal(historyAfterDeletion.visitas[0].km, 50000);
    assert.deepEqual(historyAfterDeletion.visitas[0].itens, []);
    assert.equal(historyAfterDeletion.visitas[0].valor, 0);
    assert.equal(
      historyAfterDeletion.visitas[1].itens[0].descricao,
      serviceDescription,
    );
    assert.deepEqual(
      (await rpc("oficina_buscar", ["TST1A23", "placa"]))[0].ultima_visita
        .itens,
      [],
    );

    const mixedVisitId = randomUUID();
    await rpc("oficina_criar_os", [
      {
        id: mixedVisitId,
        veiculo_id: servicedVehicle,
        status: "entregue",
        itens: [
          {
            tipo: "servico",
            descricao: "Serviço lançado por engano",
            valor: 125,
            garantia_dias: 30,
          },
          { tipo: "servico", descricao: "Serviço correto", valor: 80 },
          { tipo: "peca", descricao: "Filtro", valor: 45 },
        ],
      },
    ]);
    const mixed = (
      await rpc("oficina_detalhe", [servicedVehicle])
    ).visitas.find((entry) => entry.id === mixedVisitId);
    const part = mixed.itens.find((item) => item.tipo === "peca");
    const duplicate = mixed.itens.find(
      (item) => item.descricao === "Serviço lançado por engano",
    );
    assert.equal(
      await rpc("oficina_excluir_servico", [
        servicedVehicle,
        mixedVisitId,
        part.id,
      ]),
      false,
    );
    assert.equal(
      await rpc("oficina_excluir_servico", [
        servicedVehicle,
        mixedVisitId,
        duplicate.id,
      ]),
      true,
    );
    const mixedAfterDeletion = (
      await rpc("oficina_detalhe", [servicedVehicle])
    ).visitas.find((entry) => entry.id === mixedVisitId);
    assert.equal(mixedAfterDeletion.valor, 125);
    assert.deepEqual(
      mixedAfterDeletion.itens.map((item) => item.descricao).sort(),
      ["Filtro", "Serviço correto"],
    );
    const first = await rpc("oficina_detalhe", [id]);
    const visit = {
      id: randomUUID(),
      veiculo_id: id,
      km: "48200",
      status: "entregue",
      data: "2026-06-12T12:00:00Z",
      observacoes: "Observação pessoal",
      itens: [
        {
          tipo: "servico",
          descricao: "Troca de óleo",
          valor: 100,
          garantia_dias: 90,
        },
      ],
    };
    await rpc("oficina_criar_os", [visit]);
    await rpc("oficina_criar_os", [visit]);
    const next = await rpc("oficina_salvar_veiculo", [
      {
        ...input,
        id,
        updated_at: first.updated_at,
        placa: "ABC1D23",
        trocar_proprietario: true,
        telefone: "11988887777",
        nome: "Cliente teste B",
        consentimento_whatsapp: false,
      },
    ]);
    assert.equal(next, id);
    const detail = await rpc("oficina_detalhe", [id]);
    assert.equal(detail.visitas.length, 1);
    assert.equal(detail.visitas[0].cliente.id, first.cliente.id);
    assert.notEqual(detail.cliente.id, first.cliente.id);
    assert.equal(detail.visitas[0].valor, 100);
    assert.equal(
      (await rpc("oficina_buscar", ["abc-1234", "placa"]))[0].correspondencia,
      "anterior",
    );
    assert.equal((await rpc("oficina_buscar", ["ABC1D24", "placa"]))[0].id, id);
    assert.equal(
      (await rpc("oficina_buscar", ["1198888", "cliente"]))[0].id,
      id,
    );
    await assert.rejects(
      rpc("oficina_salvar_veiculo", [
        { ...input, id, updated_at: first.updated_at },
      ]),
      /cadastro foi alterado/,
    );
    await assert.rejects(
      rpc("oficina_salvar_veiculo", [{ ...input, placa: "XYZ9A99" }]),
      /chassi/,
    );
    const beforeClients = (
      await db.query("select count(*) total from oficina_clientes")
    ).rows[0].total;
    await assert.rejects(
      rpc("oficina_salvar_veiculo", [
        {
          ...input,
          placa: "ABC1D23",
          trocar_proprietario: true,
          chassi: "",
          telefone: "21977776666",
          nome: "Cliente duplicado",
        },
      ]),
      /placa/,
    );
    assert.equal(
      (await db.query("select count(*) total from oficina_clientes")).rows[0]
        .total,
      beforeClients,
    );
    const lowerKm = {
      ...visit,
      id: randomUUID(),
      km: "1000",
      status: "na_oficina",
    };
    await assert.rejects(rpc("oficina_criar_os", [lowerKm]), /quilometragem/);
    await rpc("oficina_criar_os", [{ ...lowerKm, km_confirmado: true }]);
    await assert.rejects(
      rpc("oficina_criar_os", [{ ...lowerKm, id: randomUUID(), km: "50000" }]),
      /uma_ativa/,
    );
    await rpc("oficina_status_os", [lowerKm.id, "entregue"]);
    const invalid = {
      ...visit,
      id: randomUUID(),
      itens: [{ tipo: "servico", descricao: "Inválido", valor: -1 }],
    };
    await assert.rejects(rpc("oficina_criar_os", [invalid]), /check/);
    assert.equal(
      (
        await db.query("select count(*) total from oficina_os where id=$1", [
          invalid.id,
        ])
      ).rows[0].total,
      0,
    );
    await db.exec("reset role");
    await db.exec(`
      create table public.fila_usuarios(
        id uuid,placa text,modelo text,telefone text,cliente_nome text,created_at timestamptz,
        status text,arquivado boolean,servico_nome text,observacoes text);
      insert into public.fila_usuarios values(
        gen_random_uuid(),'ABC-1234','Gol','11999998888','Cliente teste A','2020-01-01',
        'pronto',true,'Revisão antiga','Observações pessoais');
    `);
    await db.exec("set role authenticated");
    const imported = await rpc("oficina_importar_fila", [id]);
    assert.equal(imported.importados, 1);
    assert.equal((await rpc("oficina_importar_fila", [id])).importados, 0);
    const reminder = {
      id: randomUUID(),
      veiculo_id: id,
      tipo: "Óleo",
      data_prevista: "2000-01-01",
      km_previsto: "60000",
    };
    await rpc("oficina_salvar_lembrete", [reminder]);
    await rpc("oficina_salvar_lembrete", [reminder]);
    assert.equal((await rpc("oficina_detalhe", [id])).lembretes.length, 1);
    await assert.rejects(
      rpc("oficina_marcar_contato", [reminder.id]),
      /consentimento/,
    );
    await rpc("oficina_anonimizar_cliente", [first.cliente.id]);
    await db.exec("reset role");
    const legacyPrivacy = (await db.query("select * from fila_usuarios"))
      .rows[0];
    assert.equal(legacyPrivacy.telefone, "");
    assert.equal(legacyPrivacy.cliente_nome, "Cliente anonimizado");
    assert.equal(legacyPrivacy.observacoes, null);
    await db.exec("set role authenticated");
    const afterPrivacy = await rpc("oficina_detalhe", [id]);
    assert.equal(
      afterPrivacy.visitas.find((o) => o.id === visit.id).observacoes,
      null,
    );
    assert.equal(
      afterPrivacy.visitas.find((o) => o.id === visit.id).cliente.nome,
      "Cliente anonimizado",
    );
    assert.equal(afterPrivacy.cliente.nome, "Cliente teste B");
    const current = await rpc("oficina_detalhe", [id]);
    await rpc("oficina_salvar_veiculo", [
      {
        ...input,
        id,
        updated_at: current.updated_at,
        cliente_updated_at: current.cliente.updated_at,
        placa: current.placa,
        telefone: "21988887777",
        nome: current.cliente.nome,
        consentimento_whatsapp: true,
      },
    ]);
    assert.equal(
      (await rpc("oficina_detalhe", [id])).cliente.id,
      current.cliente.id,
    );
    await rpc("oficina_marcar_contato", [reminder.id]);
    assert.equal((await rpc("oficina_painel", [])).lembretes.length, 0);
    const attachmentId = randomUUID();
    const path = id + "/" + attachmentId + ".jpg";
    await rpc("oficina_registrar_anexo", [
      {
        id: attachmentId,
        veiculo_id: id,
        os_id: null,
        tipo: "documento",
        nome: "crlv.jpg",
        mime: "image/jpeg",
        caminho: path,
      },
    ]);
    const pending = await rpc("oficina_anonimizar_cliente", [
      current.cliente.id,
    ]);
    assert.equal(pending[0], path);
    assert.equal((await rpc("oficina_detalhe", [id])).anexos.length, 0);
    await rpc("oficina_concluir_anonimizacao", [current.cliente.id]);
    assert.equal(
      (await db.query("select * from oficina_anexos")).rows.length,
      0,
    );
    const deleteInput = {
      placa: "DEL1A23",
      modelo: "Carro de teste",
      telefone: "31955554444",
      nome: "Cliente com dois veículos",
      chassi: "9BWZZZ377VT004252",
    };
    const vehicleToDelete = await rpc("oficina_salvar_veiculo", [deleteInput]);
    const sibling = await rpc("oficina_salvar_veiculo", [
      { ...deleteInput, placa: "OUT9B34", chassi: "" },
    ]);
    const visitToDelete = randomUUID();
    await rpc("oficina_criar_os", [
      {
        id: visitToDelete,
        veiculo_id: vehicleToDelete,
        status: "na_oficina",
        itens: [
          {
            tipo: "servico",
            descricao: "Serviço que será removido",
            valor: 110,
          },
        ],
        lembrete: { tipo: "Revisão", data_prevista: "2027-01-02" },
      },
    ]);
    const deleting = await rpc("oficina_detalhe", [vehicleToDelete]);
    const deletingAttachment = randomUUID();
    const deletingPath = `${vehicleToDelete}/${deletingAttachment}.jpg`;
    await rpc("oficina_registrar_anexo", [
      {
        id: deletingAttachment,
        veiculo_id: vehicleToDelete,
        os_id: visitToDelete,
        tipo: "entrada",
        nome: "carro.jpg",
        mime: "image/jpeg",
        caminho: deletingPath,
      },
    ]);
    await db.exec("reset role");
    await db.query(
      "insert into storage.objects(bucket_id,name) values ('oficina-anexos',$1)",
      [deletingPath],
    );
    await db.exec("set role authenticated");
    await assert.rejects(
      rpc("oficina_excluir_veiculo", [vehicleToDelete, "2000-01-01T00:00:00Z"]),
      /cadastro mudou/,
    );
    assert.equal(
      await rpc("oficina_excluir_veiculo", [
        vehicleToDelete,
        deleting.updated_at,
      ]),
      true,
    );
    assert.equal(
      await rpc("oficina_excluir_veiculo", [
        vehicleToDelete,
        deleting.updated_at,
      ]),
      false,
    );
    await assert.rejects(
      rpc("oficina_detalhe", [vehicleToDelete]),
      /não encontrado/,
    );
    assert.deepEqual(
      await rpc("oficina_buscar", [deleteInput.placa, "placa"]),
      [],
    );
    const afterDeletePanel = await rpc("oficina_painel", []);
    assert.ok(
      !afterDeletePanel.ativos.some((entry) => entry.id === visitToDelete),
    );
    assert.ok(
      !afterDeletePanel.lembretes.some(
        (entry) => entry.veiculo_id === vehicleToDelete,
      ),
    );
    assert.equal(
      (await rpc("oficina_detalhe", [sibling])).cliente.id,
      deleting.cliente.id,
    );
    const replacement = await rpc("oficina_salvar_veiculo", [deleteInput]);
    assert.notEqual(replacement, vehicleToDelete);
    assert.deepEqual((await rpc("oficina_detalhe", [replacement])).visitas, []);

    assert.deepEqual(
      await rpc("oficina_listar_arquivos_excluidos", [vehicleToDelete]),
      [deletingPath],
    );
    assert.equal(
      await rpc("oficina_concluir_exclusao_arquivos", [[deletingPath]]),
      false,
    );
    await db.exec("reset role");
    // Simula a remoção bem-sucedida pelo Storage API.
    await db.query(
      "delete from storage.objects where bucket_id='oficina-anexos' and name=$1",
      [deletingPath],
    );
    await db.exec("set role authenticated");
    assert.equal(
      await rpc("oficina_concluir_exclusao_arquivos", [[deletingPath]]),
      true,
    );
    assert.deepEqual(
      await rpc("oficina_listar_arquivos_excluidos", [vehicleToDelete]),
      [],
    );
    const car = await rpc("oficina_salvar_veiculo", [
      { placa: "GAR7A12", modelo: "Teste de retorno", telefone: "11977774444" },
    ]);
    const list = (filter, offset = 0) =>
      rpc("oficina_listar_veiculos", [filter, offset]);
    assert.equal((await list("todos")).find((v) => v.id === car).status, null);
    const entry = {
      id: randomUUID(),
      veiculo_id: car,
      status: "na_oficina",
      lembrete: { tipo: "Retorno programado", data_prevista: "2090-01-01" },
      itens: [
        {
          tipo: "servico",
          descricao: "Revisão dos freios",
          valor: 50,
          garantia_dias: 90,
        },
      ],
    };
    await rpc("oficina_criar_os", [entry]);
    assert.ok((await list("oficina")).some((v) => v.id === car));
    const extra = [
      {
        id: randomUUID(),
        tipo: "peca",
        descricao: "Pastilha",
        valor: 80,
        garantia_dias: 30,
      },
    ];
    await rpc("oficina_adicionar_itens", [car, entry.id, extra]);
    await rpc("oficina_adicionar_itens", [car, entry.id, extra]);
    await rpc("oficina_status_os", [entry.id, "pronto"]);
    await rpc("oficina_status_os", [entry.id, "entregue"]);
    const original = (await rpc("oficina_detalhe", [car])).visitas[0];
    assert.equal(original.valor, 130);
    assert.equal(original.itens.length, 2);
    assert.ok(original.saida_em);
    assert.ok((await list("entregues")).some((v) => v.id === car));
    assert.ok((await list("garantia")).some((v) => v.id === car));
    await assert.rejects(
      rpc("oficina_status_os", [entry.id, "em_servico"]),
      /nova entrada/,
    );
    await assert.rejects(
      rpc("oficina_adicionar_itens", [
        car,
        entry.id,
        [{ ...extra[0], id: randomUUID() }],
      ]),
      /entregue/,
    );
    const warrantyItem = original.itens.find((item) => item.tipo === "servico");
    const returned = {
      ...entry,
      id: randomUUID(),
      data: new Date().toISOString(),
    };
    await assert.rejects(
      rpc("oficina_retorno_garantia", [
        { ...returned, veiculo_id: replacement },
        warrantyItem.id,
      ]),
      /deste veículo/,
    );
    await assert.rejects(
      rpc("oficina_retorno_garantia", [
        { ...returned, data: "2000-01-01" },
        warrantyItem.id,
      ]),
      /prazo/,
    );
    await rpc("oficina_retorno_garantia", [returned, warrantyItem.id]);
    await rpc("oficina_retorno_garantia", [returned, warrantyItem.id]);
    assert.ok(
      (await list("retornos")).some(
        (v) =>
          v.id === car &&
          v.quantidade === 2 &&
          v.retorno_garantia === warrantyItem.descricao,
      ),
    );
    assert.ok(!(await list("entregues")).some((v) => v.id === car));
    await rpc("oficina_excluir_servico", [car, entry.id, warrantyItem.id]);
    const history = (await rpc("oficina_detalhe", [car])).visitas;
    assert.equal(
      history.find((v) => v.id === returned.id).garantia_origem.os_id,
      entry.id,
    );
    assert.equal(
      history.find((v) => v.id === returned.id).garantia_origem.descricao,
      warrantyItem.descricao,
    );
    const oldEntry = history.find((v) => v.id === entry.id);
    const savedOn = utils.workshopDay(oldEntry.data);
    const exitOn = utils.workshopDay(oldEntry.saida_em);
    const editArgs = [
      car,
      entry.id,
      oldEntry.gestao_revisao,
      savedOn,
      exitOn,
      48200,
      "  Registro corrigido  ",
      false,
    ];
    await assert.rejects(
      rpc("oficina_editar_entrada", [replacement, ...editArgs.slice(1)]),
      /não encontrada/,
    );
    const invalidDates = [...editArgs];
    invalidDates[4] = "2000-01-01";
    await assert.rejects(rpc("oficina_editar_entrada", invalidDates), /saída/);
    await rpc("oficina_editar_entrada", editArgs);
    const updatedEntry = (await rpc("oficina_detalhe", [car])).visitas.find(
      (v) => v.id === entry.id,
    );
    assert.equal(updatedEntry.km, 48200);
    assert.equal(updatedEntry.observacoes, "Registro corrigido");
    assert.equal(updatedEntry.saida_em, oldEntry.saida_em);
    assert.equal(updatedEntry.concluida_em, oldEntry.concluida_em);
    assert.equal(updatedEntry.itens[0].id, extra[0].id);

    const returnEntry = history.find((v) => v.id === returned.id);
    const returnEdit = [
      car,
      returned.id,
      returnEntry.gestao_revisao,
      utils.workshopDay(returnEntry.data),
      null,
      47000,
      "Cliente retornou.",
      false,
    ];
    await assert.rejects(
      rpc("oficina_editar_entrada", returnEdit),
      /confirme a quilometragem/i,
    );
    await rpc("oficina_editar_entrada", [...returnEdit.slice(0, -1), true]);
    const managedPhoto = randomUUID();
    await rpc("oficina_registrar_anexo", [
      {
        id: managedPhoto,
        veiculo_id: car,
        os_id: entry.id,
        tipo: "entrada",
        nome: "foto-entrada.jpg",
        mime: "image/jpeg",
        caminho: `${car}/${managedPhoto}.jpg`,
      },
    ]);
    await assert.rejects(
      rpc("oficina_excluir_entrada", [car, entry.id, oldEntry.gestao_revisao]),
      /entrada mudou/i,
    );
    assert.equal(
      await rpc("oficina_excluir_entrada", [
        replacement,
        entry.id,
        updatedEntry.gestao_revisao,
      ]),
      false,
    );
    assert.equal(
      await rpc("oficina_excluir_entrada", [
        car,
        entry.id,
        updatedEntry.gestao_revisao,
      ]),
      true,
    );
    assert.equal(
      await rpc("oficina_excluir_entrada", [
        car,
        entry.id,
        updatedEntry.gestao_revisao,
      ]),
      false,
    );
    const managed = await rpc("oficina_detalhe", [car]);
    assert.deepEqual(
      managed.visitas.map((visit) => visit.id),
      [returned.id],
    );
    assert.equal(managed.visitas[0].km_confirmado, true);
    assert.equal(managed.visitas[0].garantia_origem.os_id, entry.id);
    assert.equal(
      managed.anexos.find((photo) => photo.id === managedPhoto).os_id,
      null,
    );
    assert.equal(managed.lembretes.length, 1);
    assert.equal(managed.lembretes[0].os_id, returned.id);

    // Oil change & reminder management: edit, reopen, validation and delete
    const managedReminder = managed.lembretes[0];
    await assert.rejects(
      rpc("oficina_atualizar_lembrete", [
        {
          id: managedReminder.id,
          veiculo_id: replacement,
          tipo: "Troca de óleo",
          data_prevista: "2027-06-01",
          km_previsto: "60000",
        },
      ]),
      /Lembrete não encontrado/,
    );
    await assert.rejects(
      rpc("oficina_atualizar_lembrete", [
        {
          id: managedReminder.id,
          veiculo_id: car,
          tipo: "   ",
          data_prevista: "2027-06-01",
          km_previsto: "60000",
        },
      ]),
      /serviço/,
    );
    await assert.rejects(
      rpc("oficina_atualizar_lembrete", [
        {
          id: managedReminder.id,
          veiculo_id: car,
          tipo: "Troca de óleo",
          data_prevista: "",
          km_previsto: "",
        },
      ]),
      /data prevista ou o km/,
    );
    await rpc("oficina_atualizar_lembrete", [
      {
        id: managedReminder.id,
        veiculo_id: car,
        tipo: "Troca de óleo sintético",
        data_prevista: "2027-06-15",
        km_previsto: "58000",
      },
    ]);
    const editedVehicle = await rpc("oficina_detalhe", [car]);
    assert.equal(editedVehicle.lembretes[0].tipo, "Troca de óleo sintético");
    assert.equal(editedVehicle.lembretes[0].data_prevista, "2027-06-15");
    assert.equal(editedVehicle.lembretes[0].km_previsto, 58000);
    // Mark contact after enabling consent, then reopen via update
    await rpc("oficina_salvar_veiculo", [
      {
        id: car,
        updated_at: editedVehicle.updated_at,
        cliente_updated_at: editedVehicle.cliente.updated_at,
        placa: editedVehicle.placa,
        modelo: editedVehicle.modelo,
        telefone: "11977774444",
        nome: "Cliente óleo",
        consentimento_whatsapp: true,
      },
    ]);
    await rpc("oficina_marcar_contato", [managedReminder.id]);
    assert.equal(
      (await rpc("oficina_detalhe", [car])).lembretes[0].enviado,
      true,
    );
    await rpc("oficina_atualizar_lembrete", [
      {
        id: managedReminder.id,
        veiculo_id: car,
        tipo: "Troca de óleo sintético",
        data_prevista: "2027-12-15",
        km_previsto: "68000",
        enviado: false,
      },
    ]);
    const reopened = (await rpc("oficina_detalhe", [car])).lembretes[0];
    assert.equal(reopened.enviado, false);
    assert.equal(reopened.enviado_em, null);
    assert.equal(
      await rpc("oficina_excluir_lembrete", [replacement, managedReminder.id]),
      false,
    );
    assert.equal(
      await rpc("oficina_excluir_lembrete", [car, managedReminder.id]),
      true,
    );
    assert.equal(
      await rpc("oficina_excluir_lembrete", [car, managedReminder.id]),
      false,
    );
    assert.equal((await rpc("oficina_detalhe", [car])).lembretes.length, 0);

    assert.ok(!(await list("retornos")).some((v) => v.id === car));
    assert.deepEqual(await list("todos", 10000), []);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      randomUUID(),
    ]);
    assert.equal(
      (await db.query("select * from oficina_veiculos")).rows.length,
      0,
    );
    await assert.rejects(list("todos"), /não tem acesso/);
    await assert.rejects(
      rpc("oficina_editar_entrada", editArgs),
      /não tem acesso/,
    );
    await assert.rejects(
      rpc("oficina_excluir_entrada", [
        car,
        entry.id,
        updatedEntry.gestao_revisao,
      ]),
      /não tem acesso/,
    );
    await assert.rejects(
      rpc("oficina_retorno_garantia", [returned, warrantyItem.id]),
      /não tem acesso/,
    );
    await assert.rejects(rpc("oficina_painel", []), /não tem acesso/);
    await assert.rejects(
      rpc("oficina_excluir_veiculo", [vehicleToDelete, deleting.updated_at]),
      /não tem acesso/,
    );
    await assert.rejects(
      rpc("oficina_excluir_servico", [
        servicedVehicle,
        mixedVisitId,
        duplicate.id,
      ]),
      /não tem acesso/,
    );
    await assert.rejects(
      rpc("oficina_atualizar_lembrete", [
        {
          id: managedReminder.id,
          veiculo_id: car,
          tipo: "Troca de óleo",
          data_prevista: "2027-01-01",
        },
      ]),
      /não tem acesso/,
    );
    await assert.rejects(
      rpc("oficina_excluir_lembrete", [car, managedReminder.id]),
      /não tem acesso/,
    );
    await db.query("select set_config('request.jwt.claim.sub','',false)");
    assert.equal(
      (await db.query("select * from oficina_veiculos")).rows.length,
      0,
    );
    await assert.rejects(rpc("oficina_painel", []), /Entre no painel/);
    await db.exec("reset role; set role anon");
    await assert.rejects(
      db.query("select * from oficina_clientes"),
      /permission denied/,
    );
    await assert.rejects(rpc("oficina_painel", []), /permission denied/);
    await assert.rejects(
      rpc("oficina_editar_entrada", editArgs),
      /permission denied/,
    );
    await assert.rejects(
      rpc("oficina_excluir_entrada", [
        car,
        entry.id,
        updatedEntry.gestao_revisao,
      ]),
      /permission denied/,
    );
    await assert.rejects(
      rpc("oficina_excluir_veiculo", [vehicleToDelete, deleting.updated_at]),
      /permission denied/,
    );
    await assert.rejects(
      rpc("oficina_excluir_servico", [
        servicedVehicle,
        mixedVisitId,
        duplicate.id,
      ]),
      /permission denied/,
    );
    await assert.rejects(
      rpc("oficina_atualizar_lembrete", [
        {
          id: managedReminder.id,
          veiculo_id: car,
          tipo: "Troca de óleo",
          data_prevista: "2027-01-01",
        },
      ]),
      /permission denied/,
    );
    await assert.rejects(
      rpc("oficina_excluir_lembrete", [car, managedReminder.id]),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});

test("oil interval clamps month ends and QR login redirects stay inside the admin", () => {
  assert.equal(utils.nextMaintenance("2026-08-31", 48200).date, "2027-02-28");
  assert.equal(utils.nextMaintenance("2026-08-31", 48200).km, "58200");
  assert.equal(utils.nextMaintenance("2026-08-31", 0, 6, 5000).km, "5000");
  assert.equal(utils.nextMaintenance("", 48200, 6, 10000).date, "");
  assert.equal(utils.nextMaintenance("", 48200, 6, 10000).km, "58200");
  assert.equal(
    utils.safeAdminReturnPath("https://evil.test/admin/dashboard"),
    "/admin/dashboard",
  );
  assert.equal(
    utils.safeAdminReturnPath("/admin/dashboard/recepcao?veiculo=abc"),
    "/admin/dashboard/recepcao?veiculo=abc",
  );
});

test("oil reminder statuses, primary selection and accent-insensitive preset search", () => {
  const overdueByDate = utils.reminderSummary(
    { data_prevista: "2026-12-10", km_previsto: 60000, enviado: false },
    50000,
    "2026-12-18",
  );
  assert.equal(overdueByDate.state, "vencido");
  assert.equal(overdueByDate.dueByDate, true);
  assert.equal(overdueByDate.dueByKm, false);

  const overdueByKm = utils.reminderSummary(
    { data_prevista: "2027-05-01", km_previsto: 50000, enviado: false },
    51200,
    "2026-12-18",
  );
  assert.equal(overdueByKm.state, "vencido");
  assert.equal(overdueByKm.dueByKm, true);

  const approachingByDate = utils.reminderSummary(
    { data_prevista: "2027-01-05", km_previsto: 65000, enviado: false },
    50000,
    "2026-12-18",
  );
  assert.equal(approachingByDate.state, "proximo");

  const approachingByKm = utils.reminderSummary(
    { data_prevista: "2027-06-01", km_previsto: 50800, enviado: false },
    50000,
    "2026-12-18",
  );
  assert.equal(approachingByKm.state, "proximo");

  const ok = utils.reminderSummary(
    { data_prevista: "2027-06-01", km_previsto: 60000, enviado: false },
    50000,
    "2026-12-18",
  );
  assert.equal(ok.state, "em_dia");

  const sent = utils.reminderSummary(
    { data_prevista: "2020-01-01", km_previsto: 1000, enviado: true },
    99999,
    "2026-12-18",
  );
  assert.equal(sent.state, "concluido");

  const picked = utils.pickPrimaryReminder(
    [
      {
        id: "r1",
        tipo: "Filtro de ar",
        data_prevista: "2027-06-01",
        km_previsto: 65000,
        enviado: false,
      },
      {
        id: "r2",
        tipo: "Troca de óleo",
        data_prevista: "2026-12-15",
        km_previsto: 58000,
        enviado: false,
      },
      {
        id: "r3",
        tipo: "Revisão",
        data_prevista: "2026-11-01",
        km_previsto: 40000,
        enviado: true,
      },
    ],
    50000,
    "2026-12-18",
  );
  assert.equal(picked.id, "r2");

  // Accent-insensitive & multi-term search
  const oilMatches = servicos.filtrarServicos("oleo", "");
  assert.ok(oilMatches.some((item) => item.id === "oleo-motor"));
  const gearboxMatches = servicos.filtrarServicos("oleo cambio", "");
  assert.ok(gearboxMatches.some((item) => item.id === "oleo-cambio"));
  const revMatches = servicos.filtrarServicos("revisao", "");
  assert.ok(revMatches.some((item) => item.id === "revisao"));

  // Oil type labels produce natural WhatsApp reminder copy & auto intervals
  const oilMsg = servicos.mensagemRetornoServico({
    tipo: utils.formatOilReminderType("Sintético"),
    nome: "Carlos Silva",
    modelo: "Onix 1.0",
  });
  assert.ok(oilMsg.includes("Olá, Carlos!"));
  assert.ok(oilMsg.includes("troca de óleo do seu Onix 1.0"));
  assert.equal(utils.isOilServiceType("Troca de óleo · Mineral"), true);
  assert.equal(utils.isOilServiceType("Correia dentada"), false);

  // KM input mask formats with thousand dots and strips dots/commas cleanly on save
  assert.equal(masks.maskKm("48200"), "48.200");
  assert.equal(masks.maskKm("48.200"), "48.200");
  assert.equal(masks.maskKm("48,200"), "48.200");
  assert.equal(masks.maskKm("125000 km"), "125.000");
  assert.equal(masks.maskKm("000450"), "450");
  assert.equal(masks.maskKm("0"), "0");
  assert.equal(masks.maskKm(""), "");
  assert.equal(masks.kmToNumber("48.200"), 48200);
  assert.equal(masks.kmToNumber("48,200"), 48200);
  assert.equal(masks.kmToNumber(""), null);
  assert.equal(masks.kmToString("48.200"), "48200");
  assert.equal(masks.kmToString("0"), "0");
  assert.equal(masks.numberToKmMask(148500), "148.500");
  assert.equal(masks.numberToKmMask(null), "");

  // Complete maintenance variations catalog (oil, belts, filters, brakes, fluids, battery, etc.)
  assert.ok(trocas.TROCA_CATALOGO.length >= 17);
  for (const tipo of trocas.TROCA_CATALOGO) {
    assert.ok(tipo.variacoes.length >= 2, `${tipo.id} should have variations`);
    const padrao = trocas.getVariacaoPadrao(tipo);
    assert.ok(padrao.meses > 0 && padrao.km > 0);
  }
  const belt = trocas.detectarTrocaPorTexto("Troca da correia dentada 50.000 km");
  assert.equal(belt.tipo.id, "correia-dentada");
  const fuel = trocas.detectarTrocaPorTexto("Filtro de combustivel diesel");
  assert.equal(fuel.tipo.id, "filtro-combustivel");
  const air = trocas.detectarTrocaPorTexto("Filtro de ar estrada de terra");
  assert.equal(air.tipo.id, "filtro-ar");
  const plugs = trocas.detectarTrocaPorTexto("Velas de ignição · Iridium/Platina");
  assert.equal(plugs.tipo.id, "velas");
  assert.equal(plugs.variacao.id, "velas-iridium");
  assert.equal(trocas.trocaPorPresetId("correia-dentada").tipo.id, "correia-dentada");
  assert.equal(trocas.trocaPorPresetId("filtro-combustivel").tipo.id, "filtro-combustivel");
  assert.equal(trocas.trocaPorPresetId("bateria").tipo.id, "bateria");

  // WhatsApp messages adapt naturally for all replacement variation titles
  const beltMsg = servicos.mensagemRetornoServico({
    tipo: "Correia dentada · 60.000 km",
    nome: "Ana",
    modelo: "HB20",
  });
  assert.ok(beltMsg.includes("correia dentada do seu HB20"));
  const fuelMsg = servicos.mensagemRetornoServico({
    tipo: "Filtro de combustível · Flex",
    nome: "Ana",
    modelo: "HB20",
  });
  assert.ok(fuelMsg.includes("filtro de combustível do seu HB20"));
  const batteryMsg = servicos.mensagemRetornoServico({
    tipo: "Bateria · Start-Stop AGM",
    nome: "Ana",
    modelo: "Compass",
  });
  assert.ok(batteryMsg.includes("bateria do seu Compass"));
});
