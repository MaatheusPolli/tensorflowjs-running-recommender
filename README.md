# 🏃 Recomendação de Treino de Corrida (TensorFlow.js)

Projeto acadêmico da pós-graduação em **Engenharia de Software com IA Aplicada**. Uma rede neural simples, treinada no próprio navegador com TensorFlow.js, recomenda a intensidade do treino de corrida a partir dos dados do corredor.

> O modelo é treinado no navegador e pode ser salvo junto com o histórico de treino no IndexedDB.

## 🎯 Objetivo

Aplicar na prática os conceitos de redes neurais: normalização de dados, one-hot encoding, camadas densas, funções de ativação e treinamento supervisionado, num contexto real e pessoal.

## 🧠 Como funciona

A rede recebe 4 entradas e classifica o treino em uma de 3 categorias: **leve**, **moderado** ou **intenso**.

| Entrada | Descrição | Faixa |
|---------|-----------|-------|
| Pace | Ritmo de corrida (min/km) | 5:00 – 8:00 |
| Distância | Distância planejada | 1 – 5 km |
| Frequência semanal | Dias de treino na semana | 1 – 7 |
| Nível de cansaço | Cansaço acumulado (subjetivo) | 1 – 10 |

### Arquitetura da rede

```
Entrada [4] → Dense(64, ReLU) → Dense(32, ReLU) → Saída(3, Softmax)
```

- **ReLU:** zera os valores negativos e deixa passar o resto.
- **Softmax:** converte os scores finais em probabilidades que somam 100%.
- **Loss:** `categoricalCrossentropy`, adequada para classificação com várias classes.
- **Otimizador:** Adam.
- **Treino:** 200 épocas em lote único, com sementes fixas na inicialização dos pesos e ordem fixa dos exemplos. O histórico é reproduzível no mesmo backend, dentro do ambiente validado. Navegadores e backends diferentes podem produzir pequenas diferenças numéricas.

### Persistência local do modelo

Na primeira visita, a página treina e salva o modelo e as métricas por época. Nos acessos de mesma origem, recupera a cópia local. As cópias antigas continuam compatíveis e exibem um aviso quando o histórico está ausente. Os botões **Salvar modelo** e **Remover salvo** atualizam ou apagam a cópia. Após a remoção, a sessão atual ainda pode fazer previsões e a próxima visita treina um novo modelo.

Se o IndexedDB estiver bloqueado ou a cópia estiver ilegível, a página tenta treinar em memória. As entradas dos sliders e os resultados são processados no navegador. A obtenção do TensorFlow.js e das fontes usa serviços externos.

## 📊 Dataset

São 21 exemplos balanceados (7 por classe), criados a partir do perfil de um corredor iniciante (até 5 km, pace de cerca de 7 min/km):

| Classe | Perfil |
|--------|--------|
| leve | Cansaço alto, pace lento, pouca frequência |
| moderado | Equilíbrio entre esforço e recuperação |
| intenso | Descansado, boa frequência, pace melhorando |

## 📈 Validação

- **Gráfico de treino:** perda e acurácia por época, exibidas após o treino.
- **Leave-one-out:** para cada um dos 21 exemplos, a rede é treinada com os outros 20 e prevê o exemplo deixado de fora. O botão **Validar modelo** roda esse processo na página e mostra a acurácia e a matriz de confusão.
- **Baseline por regra:** cansaço ≥ 7 → leve; cansaço ≤ 3 e frequência ≥ 4 → intenso; demais → moderado. Serve de referência para a rede.
- **Resultados atuais (dataset de 21 exemplos):** leave-one-out 100% (matriz de confusão diagonal) e baseline 100%. Ambos os números são otimistas: o dataset é pequeno e didático, e a regra foi escrita olhando esses mesmos exemplos. Sem dados reais, não dá para afirmar que a rede generaliza.

## 📁 Estrutura

```
tensorflowjs-running-recommender/
├── index.html         interface (HTML + CSS) e carregamento do TensorFlow.js via CDN
├── app.js             interface: liga o núcleo aos elementos da página, gráfico e validação
├── src/core.js        dataset, normalização (com clamp), modelo, baseline e leave-one-out (sem DOM)
├── scripts/sanity.mjs testes de sanidade em Node (npm test)
├── scripts/build.mjs  valida a integridade da CDN e gera o artefato em dist/
├── scripts/preview.mjs servidor local do artefato
├── package.json
└── README.md
```

## 🧪 Testes

```bash
npm ci
npm test
npm run build
npm audit
```

O CI usa Node.js 22. O `npm test` executa a verificação de sintaxe (`npm run check`) e testa normalização, acurácia de treino (≥ 90%), três exemplos-âncora, distribuição softmax, reprodutibilidade, descarte de tensores e cobertura das classes na validação leave-one-out. A suíte também imprime as métricas e a matriz de confusão.

## 🚀 Como rodar

Com Node.js 22 ou superior:

```bash
npm ci
npm start
```

Abra `http://127.0.0.1:8080`. A página também pode ser aberta diretamente pelo `index.html` com acesso à CDN. O IndexedDB pode ficar indisponível via `file://`, dependendo do navegador.

Depois do treino, os sliders ficam disponíveis e mostram a recomendação com a probabilidade de cada classe.

## Versão e número de build

O projeto usa SemVer para lançamentos. A versão de lançamento é sincronizada no `package.json` e no `package-lock.json`. Para preparar uma nova versão de lançamento, rode `npm version patch --no-git-tag-version`, substituindo `patch` por `minor` ou `major` conforme a mudança. Revise e inclua os dois manifestos no commit.

A cada commit na linha principal, o número de build aumenta automaticamente. O build calcula a contagem pela linha de primeiro pai do Git e inclui parte do SHA para identificar a revisão, inclusive quando branches têm a mesma contagem. Por exemplo, `1.1.0+42.gabc123456789` representa o lançamento **1.1.0**, build **42**. Reexecutar o build do mesmo commit mantém a identificação.

- Alterações locais em arquivos rastreados geram o sufixo `.local.<hash>`, calculado sobre as entradas do artefato. Alterações em documentação ou CI entram na identificação oficial ao serem commitadas.
- Cópias sem histórico completo geram `+archive.<hash>` com base nas entradas do artefato.
- A identificação aparece no rodapé do site servido por `npm start`, em `dist/build-info.json` e no resumo do GitHub Actions. Ao abrir o HTML-fonte diretamente, o rodapé de versão ainda não foi gerado.

## Publicação no GitHub Pages

O CI testa e gera um artefato para download em pushes e pull requests para `main` ou `master`. O workflow `.github/workflows/pages.yml` também executa os testes e publica `dist/` após um push para essas branches. Ambos carregam o histórico Git completo para calcular o número de build. O artefato contém HTML, JavaScript, licença e o manifesto de versão.

Para ativar o deploy no repositório remoto, selecione **Settings → Pages → Source: GitHub Actions**. A URL publicada aparece no resumo da execução.

## Dados reais: etapa pendente

O dataset atual é sintético e didático. A etapa de dados reais depende de sessões autorizadas e rotuladas como leve, moderada ou intensa, sem identificadores pessoais no repositório. Uma avaliação com exemplos independentes permite medir o desempenho além do conjunto didático.

## 🛠 Tecnologias

- [TensorFlow.js](https://www.tensorflow.org/js): treino e inferência no navegador.
- HTML, CSS e JavaScript puro, sem frameworks.
- Fontes Bebas Neue e IBM Plex Mono (Google Fonts).

## 📚 Contexto acadêmico

Exercício da disciplina de IA Aplicada para entender, na prática:

- Pré-processamento de dados (normalização min-max).
- Codificação de rótulos (one-hot encoding).
- Redes neurais com camadas densas.
- Treinamento supervisionado com dataset pequeno.
- Execução do modelo direto no navegador.

> ⚠️ É um exercício didático, não uma orientação profissional de treino.

## Licença

Este projeto usa **licença dupla**. O texto completo está em [LICENSE](LICENSE).

- **Uso pessoal, educacional e não comercial:** livre, nos termos da licença MIT (mantenha o aviso de copyright).
- **Uso comercial:** exige licença comercial. Isso inclui usar em produto ou serviço comercial, vender acesso ou derivados, usar em atividades com fins lucrativos e implantar em empresas.

Contato para licença comercial: ma.polli@hotmail.com
