# Continuidade: impressão térmica por IP

## Objetivo

Imprimir o orçamento em uma impressora térmica Concord pela rede Wi-Fi, enviando diretamente para o IP da impressora na porta TCP 9100. O usuário já imprime por IP usando o aplicativo Android “ESC/POS Bluetooth Print Service”. O modelo exato da impressora ainda não foi informado.

## Estado atual do projeto

- O sistema é um site HTML/CSS/JavaScript executado no navegador do PC.
- O menu ganhou a página de cadastro de impressoras em `impressoras.html` e `impressoras.js`; nome e IPv4 ficam salvos no `localStorage`.
- O orçamento em `index.html` permite selecionar uma impressora cadastrada e clicar em “Imprimir orçamento”.
- A impressão atual usa `window.print()` e gera um recibo estreito para impressão pelo diálogo do navegador. Esse caminho exige que a impressora esteja instalada/configurada no Windows.
- A impressão física ainda não foi testada.

## Limite técnico e decisão pendente

O navegador não oferece ao JavaScript da página uma conexão TCP direta para a porta 9100. Isso continua valendo mesmo quando o site está salvo no PC ou servido localmente. O aplicativo Android pode abrir essa conexão por ser um aplicativo nativo.

Para enviar o orçamento diretamente ao IP sem depender do diálogo/driver do Windows, será necessário um componente nativo auxiliar no PC (ou transformar o sistema em um aplicativo desktop/nativo). Esse componente receberia os dados do site e os encaminharia em ESC/POS para o IP cadastrado na porta 9100. Ainda não foi implementado.

Na retomada:

1. Confirmar com o usuário que deseja seguir com o auxiliar local e como pretende iniciá-lo no PC.
2. Escolher a tecnologia disponível no computador; não há `package.json` no projeto e Node.js não estava disponível quando a implementação anterior foi validada.
3. Manter o auxiliar restrito ao próprio PC, encaminhar somente para impressoras cadastradas e fixar a porta TCP 9100; não criar um proxy aberto para outros destinos.
4. Enviar um recibo ESC/POS e testar com a impressora real. A marca “Concord” e a porta 9100, por si só, não confirmam todos os detalhes de codificação/corte do modelo.

## Arquivos relacionados

- [impressoras.html](./impressoras.html)
- [impressoras.js](./impressoras.js)
- [index.html](./index.html)
- [script.js](./script.js)
- [style.css](./style.css)
