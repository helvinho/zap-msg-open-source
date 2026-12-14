# Segurança

## Comunicar uma falha

Na página do repositório no GitHub, use **Security → Report a vulnerability** se a opção estiver disponível. Caso contrário, peça ao mantenedor um canal privado em uma issue sem divulgar detalhes da falha. Informe a versão, o impacto e os passos para reproduzir com dados fictícios. Não inclua senhas, cookies, chaves ou comprovantes reais.

## Hospedar uma instância

- Use HTTPS e mantenha os segredos no servidor. Use valores diferentes em desenvolvimento e produção.
- A senha é compartilhada. A sessão dura até 365 dias. Para invalidar todas as sessões, troque `AUTH_SECRET` e reinicie ou reimplante o servidor. Trocar apenas `APP_PASSWORD` mantém as sessões existentes.
- Antes de abrir o acesso à internet, configure limites de requisições para login e leitura na hospedagem e monitore o uso da API.
- O app desativa os logs do SDK da Anthropic. Configure também a hospedagem e o monitoramento para não gravar corpos de requisições, respostas, cookies ou cabeçalhos de autenticação.
- Sair encerra a sessão do navegador. Os dados locais podem permanecer no aparelho. Proteja os backups e evite dispositivos compartilhados.

## Compartilhar o código

Revise os arquivos e o histórico antes de publicar. Deixe de fora a pasta de build, arquivos de ambiente com valores reais, backups, capturas de tela e comprovantes. Se criar uma demonstração pública, use um domínio separado, dados fictícios e credenciais próprias para essa instalação.
