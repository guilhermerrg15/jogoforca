# Forca

Jogo de forca responsivo, feito com HTML, CSS e JavaScript puro. A palavra secreta fica apenas na memória da página e é apagada do formulário ao iniciar a rodada.

## Como iniciar

1. Abra `index.html` em um navegador moderno.
2. Digite uma palavra ou expressão, opcionalmente informe uma dica e escolha o número de erros.
3. Clique em **Começar jogo**. A partida funciona com o teclado virtual ou com as letras do teclado físico.

Não é necessário instalar dependências nem iniciar um servidor. A fonte pode ser carregada do Google Fonts; se não houver conexão, fontes locais alternativas serão usadas.

## Publicar no Vercel

Este é um site estático: não precisa de framework, dependências ou etapa de build.

1. Crie um repositório no GitHub. Ele pode ser privado; a aplicação publicada no Vercel ainda poderá ter uma URL pública.
2. Envie `index.html`, `styles.css`, `script.js` e `README.md` para a raiz do repositório.
3. No Vercel, selecione **Add New → Project** e importe esse repositório.
4. Deixe o framework como **Other**, sem build command e sem output directory; a raiz do repositório é a pasta do site.
5. Selecione **Deploy**. O Vercel fornecerá a URL pública e publicará automaticamente novas alterações enviadas ao GitHub.
