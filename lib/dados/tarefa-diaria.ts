/**
 * Tarefa diária (spec 2.8, RN-08, 2.11). Cada passo é uma consulta em conjunto,
 * idempotente: avisos têm chave_unica, e encerrar ou apagar duas vezes não muda nada.
 */
import 'server-only';
import { sql } from '@/lib/db';
import { MESES_DA_IDENTIDADE_BANIDA } from '@/lib/servicos/administracao';
import { agendarPushDosAvisos } from '@/lib/push';
import { apagarArquivos } from '@/lib/dados/capas';
import { criarClienteAdmin } from '@/lib/supabase/server';

export type RelatorioDaTarefa = Record<string, number>;

/** @param hoje data de hoje em America/Sao_Paulo (AAAA-MM-DD). */
export async function rodarTarefaDiaria(hoje: string): Promise<RelatorioDaTarefa> {
  const r: RelatorioDaTarefa = {};

  // Encerrar primeiro, para não lembrar de troca que já passou.
  const encerrados = await sql`
    update public.grupos g set status = 'encerrado', encerrado_em = now()
     where (g.status = 'sorteado' and (
              (g.data_troca is not null and ${hoje}::date > g.data_troca + 7)
           or (g.data_troca is null and exists (
                 select 1 from public.sorteios s where s.grupo_id = g.id and s.status = 'ativo'
                    and s.criado_em < now() - interval '90 days'))))
        or (g.status = 'aberto' and g.data_troca is not null and ${hoje}::date > g.data_troca + 30)
    returning g.id
  `;
  r.gruposEncerrados = encerrados.length;

  const sortear = await sql`
    insert into public.notificacoes (usuario_id, grupo_id, tipo, dados, chave_unica)
    select m.usuario_id, g.id, 'lembrete_sortear', jsonb_build_object('grupo', g.nome),
           'sortear:' || g.id || ':' || (g.data_troca - ${hoje}::date)
      from public.grupos g join public.membros m on m.grupo_id = g.id and m.papel = 'organizador'
     where g.status = 'aberto' and g.total_membros >= 3 and g.data_troca - ${hoje}::date in (7, 2)
    on conflict (chave_unica) do nothing returning id
  `;
  r.lembreteSortear = sortear.length;

  const lista = await sql`
    insert into public.notificacoes (usuario_id, grupo_id, tipo, dados, chave_unica)
    select m.usuario_id, g.id, 'lembrete_lista', jsonb_build_object('grupo', g.nome),
           'lista:' || g.id || ':' || m.usuario_id || ':' || g.data_troca
      from public.grupos g join public.membros m on m.grupo_id = g.id
     where g.status in ('aberto', 'sorteado') and m.total_desejos = 0 and g.data_troca - ${hoje}::date = 7
    on conflict (chave_unica) do nothing returning id
  `;
  r.lembreteLista = lista.length;

  const porta = await sql`
    insert into public.notificacoes (usuario_id, grupo_id, tipo, dados, chave_unica)
    select a.quem_tira_id, g.id, 'lembrete_porta', jsonb_build_object('grupo', g.nome),
           'porta:' || s.id || ':' || a.quem_tira_id
      from public.sorteios s
      join public.grupos g on g.id = s.grupo_id and g.status = 'sorteado'
      join public.atribuicoes a on a.sorteio_id = s.id and a.revelado_em is null
     where s.status = 'ativo' and s.criado_em < now() - interval '2 days'
    on conflict (chave_unica) do nothing returning id
  `;
  r.lembretePorta = porta.length;

  const troca = await sql`
    insert into public.notificacoes (usuario_id, grupo_id, tipo, dados, chave_unica)
    select m.usuario_id, g.id, 'lembrete_troca', jsonb_build_object('grupo', g.nome),
           'troca:' || g.id || ':' || g.data_troca || ':' || m.usuario_id
      from public.grupos g join public.membros m on m.grupo_id = g.id
     where g.status = 'sorteado' and g.data_troca - ${hoje}::date = 3
    on conflict (chave_unica) do nothing returning id
  `;
  r.lembreteTroca = troca.length;
  // No navegador, depois da resposta, para quem ligou os avisos (lib/push.ts).
  agendarPushDosAvisos([...sortear, ...lista, ...porta, ...troca].map((l) => Number(l.id)));

  // Retenção (seção 2.11).
  r.mensagensApagadas = (await sql`
    delete from public.mensagens_anonimas m using public.grupos g
     where g.id = m.grupo_id and g.status = 'encerrado' and g.encerrado_em < now() - interval '90 days' returning m.id
  `).length;
  r.mensagensPrivadasApagadas = (await sql`
    delete from public.mensagens_privadas m using public.grupos g
     where g.id = m.grupo_id and g.status = 'encerrado' and g.encerrado_em < now() - interval '90 days' returning m.id
  `).length;
  r.bloqueiosApagados = (await sql`
    delete from public.bloqueios_mensagens b using public.grupos g
     where g.id = b.grupo_id and g.status = 'encerrado' and g.encerrado_em < now() - interval '90 days' returning 1
  `).length;
  r.paresApagados = (await sql`
    delete from public.atribuicoes a using public.grupos g
     where g.id = a.grupo_id and g.status = 'encerrado' and g.encerrado_em < now() - interval '24 months' returning a.id
  `).length;
  // Amigos Kids (spec 0002, seção 6): nome, idade e vínculo da criança, 24 meses depois do fim.
  r.criancasApagadas = (await sql`
    delete from public.kids_criancas c using public.grupos g
     where g.id = c.grupo_id and g.status = 'encerrado' and g.encerrado_em < now() - interval '24 months' returning c.id
  `).length;
  // Amigos Kids, fatia 4: a lista de desejos da criança, 90 dias depois do fim.
  r.desejosKidsApagados = (await sql`
    delete from public.kids_desejos d using public.grupos g
     where g.id = d.grupo_id and g.status = 'encerrado' and g.encerrado_em < now() - interval '90 days' returning d.id
  `).length;
  // Entrar pelo celular (spec 0004, seção 6): a lista de números sai com as conversas.
  r.listasDeCelularApagadas = (await sql`
    delete from public.grupo_celulares c using public.grupos g
     where g.id = c.grupo_id and g.status = 'encerrado' and g.encerrado_em < now() - interval '90 days' returning 1
  `).length;
  r.avisosApagados = (await sql`delete from public.notificacoes where criado_em < now() - interval '90 days' returning id`).length;
  r.denunciasApagadas = (await sql`delete from public.denuncias where criado_em < now() - interval '12 months' returning id`).length;
  // A auditoria comum fica 12 meses; a da administração, 24 (spec 0003, seção 7).
  r.auditoriaApagada = (await sql`
    delete from public.auditoria
     where (acao not like 'admin.%' and criado_em < now() - interval '12 months')
        or (acao like 'admin.%' and criado_em < now() - interval '24 months') returning id
  `).length;
  // Medidas: 24 meses depois do fim. Identidade banida: 24 meses depois do banimento (spec
  // 0003, seção 15), também as gravadas sem prazo antes desta regra.
  r.medidasApagadas = (await sql`
    delete from public.sancoes
     where coalesce(desfeita_em, ate) is not null and coalesce(desfeita_em, ate) < now() - interval '24 months' returning id
  `).length;
  r.identidadesBanidasApagadas = (await sql`
    delete from public.identidades_banidas
     where least(expira_em, criado_em + make_interval(months => ${MESES_DA_IDENTIDADE_BANIDA}::int)) <= now() returning id
  `).length;
  // Atendimentos: o e-mail de contato sai 24 meses depois de tratado; os pedidos LGPD ficam
  // 5 anos (prova de que o titular foi atendido); os outros, 24 meses.
  r.emailsDeAtendimentoApagados = (await sql`
    update public.atendimentos set email_contato = null
     where email_contato is not null and status <> 'aberto' and coalesce(respondido_em, criado_em) < now() - interval '24 months'
    returning id
  `).length;
  r.atendimentosApagados = (await sql`
    delete from public.atendimentos
     where (assunto = 'lgpd' and criado_em < now() - interval '5 years')
        or (assunto <> 'lgpd' and criado_em < now() - interval '24 months') returning id
  `).length;
  r.limitesApagados = (await sql`delete from public.eventos_limite where criado_em < now() - interval '2 days' returning 1`).length;

  // Capas órfãs: arquivo no bucket sem grupo que aponte para ele, com mais de um dia.
  const orfas = await sql<{ name: string }[]>`
    select o.name from storage.objects o
     where o.bucket_id = 'capas' and o.created_at < now() - interval '1 day'
       and not exists (select 1 from public.grupos g where g.capa_caminho = o.name)
     limit 500
  `;
  if (orfas.length) await apagarArquivos(orfas.map((o) => o.name));
  r.capasOrfasApagadas = orfas.length;

  // Banimento (spec 0003, RN-209): 30 dias para o pedido de revisão; depois a conta sai do
  // Auth (cascata no perfil e nas medidas) e sobra só a identidade banida.
  const banidos = await sql<{ usuario_id: string }[]>`
    select distinct usuario_id from public.sancoes
     where tipo = 'banimento' and desfeita_em is null and inicio < now() - interval '30 days' limit 100
  `;
  let contasBanidasApagadas = 0;
  for (const b of banidos) {
    const { error } = await criarClienteAdmin().auth.admin.deleteUser(b.usuario_id);
    if (!error || error.status === 404) contasBanidasApagadas += 1;
  }
  r.contasBanidasApagadas = contasBanidasApagadas;

  await sql`insert into public.auditoria (usuario_id, acao, alvo) values (null, 'tarefa.diaria', null)`;

  return r;
}
