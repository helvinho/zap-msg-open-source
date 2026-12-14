# Como contribuir com o Zap Msg

Para começar, siga a [instalação local](README.md#instalação-local). Use dados fictícios. Você pode testar o preenchimento manual, os cálculos e a mensagem sem uma chave da Anthropic.

## Relatar um problema

Informe o navegador, o aparelho, os passos para reproduzir, o resultado esperado e o observado. Para erros de cálculo, inclua quantidades, preços, descontos e o total esperado em centavos. Remova nomes, endereços, documentos, códigos de barras e QR codes de qualquer imagem.

Não publique falhas de segurança em issues. Consulte [como comunicar uma falha](SECURITY.md).

## Enviar uma alteração

1. Faça um fork e crie uma branch para uma mudança por vez.
2. Mantenha a interface em português do Brasil. Guarde valores monetários em centavos e preserve o preenchimento manual.
3. Inclua um teste em `lib/*.test.ts` quando alterar cálculos, interpretação da nota ou formatação da mensagem.
4. Rode as verificações abaixo. Para mudanças visuais, confira também a tela estreita e descreva o que testou.
5. Abra um pull request explicando o problema, a solução e os resultados dos testes. Use apenas exemplos fictícios.

```sh
npm run typecheck
npm test
npm run build
```

O build baixa a fonte Source Serif 4 do Google Fonts. Os testes de unidade dispensam credenciais e chamadas de IA.
