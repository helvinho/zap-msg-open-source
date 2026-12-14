# Zap Msg

Organize compras por obra e compartilhe um resumo pelo WhatsApp. O Zap Msg é um aplicativo web instalável (PWA) em português do Brasil, feito com Next.js, React e TypeScript.

Você pode digitar os itens ou usar a IA para ler até três fotos do mesmo comprovante. Confira os valores, informe a obra e escolha a conversa no menu de compartilhamento do aparelho. O aplicativo calcula os totais em centavos, divide o desconto apenas entre os itens elegíveis e avisa se a soma divergir da nota.

## Instalação local

Use Node.js 22 ou superior e npm. Na pasta do projeto, execute os comandos abaixo.

```sh
npm ci
cp .env.example .env.local
openssl rand -hex 32
```

No arquivo `.env.local`, defina uma senha exclusiva em `APP_PASSWORD` e cole o resultado do último comando em `AUTH_SECRET`. Deixe `ANTHROPIC_API_KEY` vazia para usar o preenchimento manual.

```sh
npm run dev
```

Abra [localhost:3000](http://localhost:3000), entre com a senha e toque em **Adicionar item à mão**. Para experimentar, cadastre duas unidades de um item fictício com valor total de R$ 20,00. Informe uma obra de exemplo e confira a prévia antes de compartilhar.

## Leitura opcional com IA

Para habilitar **Ler com IA**, defina sua própria `ANTHROPIC_API_KEY` no servidor e reinicie o app. As chamadas podem gerar custos. Confira se a conta tem acesso ao modelo e ao modo escolhidos.

| Variável | Padrão | Uso |
| --- | --- | --- |
| `ANTHROPIC_MODEL` | `claude-opus-5-5` | Modelo de leitura |
| `ANTHROPIC_EFFORT` | `medium` | Esforço do modelo |
| `ANTHROPIC_SPEED` | `fast` | Use `standard` para desativar o modo rápido |

Em **Ajustes**, personalize as categorias e as instruções. Por exemplo, você pode pedir que a IA classifique tintas e pincéis em Pintura. Revise a leitura antes de enviar.

## Privacidade

- O navegador armazena ajustes, rascunho, fotos do rascunho e até 50 registros de histórico. O backup em **Ajustes → Exportar** inclui ajustes e histórico, sem fotos nem rascunho.
- Ao usar **Ler com IA**, o servidor encaminha à Anthropic as fotos, categorias, instruções, nomes de até 40 lojas recentes e a data. Use a entrada manual se esses dados precisarem ficar fora da API.
- O compartilhamento usa recursos do dispositivo. O texto pode ser copiado para a área de transferência. Confira o destinatário antes de enviar.
- Não inclua senhas, chaves, backups ou notas reais nas contribuições. Consulte [Segurança](SECURITY.md).

## Hospedagem

Na Vercel, importe o projeto como Next.js, configure as variáveis no servidor e faça o deploy com HTTPS. Cada instalação usa uma senha compartilhada. Não use o prefixo `NEXT_PUBLIC_` para os segredos. No iPhone, abra o endereço no Safari e escolha **Compartilhar → Adicionar à Tela de Início**.

## Desenvolvimento

Veja [como contribuir](CONTRIBUTING.md) para rodar os testes, verificar os tipos e gerar o build.

## Licença

[MIT](LICENSE)
