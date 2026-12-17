-- Capas: só o servidor escreve no bucket (fase de contração).
-- Antes, a organizadora podia subir, trocar e apagar qualquer arquivo em `capas/<grupo_id>/`
-- direto pela API do Storage com a publishable key, pulando o reprocessamento do servidor
-- (lib/capa.ts: tira EXIF e GPS, recorta e limita o tamanho). Agora o envio e a remoção
-- passam só pelo cliente admin (lib/dados/capas.ts), depois de `exigirOrganizador`.
-- A leitura de membro (`capas_select_membro`) continua.
--
-- ORDEM EM PRODUÇÃO: aplicar só DEPOIS que o código que envia e apaga capa pelo cliente
-- admin estiver publicado. Com o código antigo no ar, a troca de capa da organizadora
-- falharia (o envio usava a sessão dela). Rollback: recriar as três políticas da
-- migração 20261216000013_cria_bucket_capas.sql.
drop policy if exists capas_insert_organizador on storage.objects;
drop policy if exists capas_update_organizador on storage.objects;
drop policy if exists capas_delete_organizador on storage.objects;
