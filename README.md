# 🏃 Recomendação de Treino de Corrida (TensorFlow.js)

Projeto acadêmico da pós-graduação em **Engenharia de Software com IA Aplicada**. Uma rede neural simples, treinada no próprio navegador com TensorFlow.js, recomenda a intensidade do treino de corrida a partir dos dados do corredor.

> Próximos passos: validação, métricas e testes.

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
- **Treino:** 200 épocas com `shuffle`, executado ao carregar a página (cerca de 2 s).

## 📊 Dataset

São 21 exemplos balanceados (7 por classe), criados a partir do perfil de um corredor iniciante (até 5 km, pace de cerca de 7 min/km):

| Classe | Perfil |
|--------|--------|
| leve | Cansaço alto, pace lento, pouca frequência |
| moderado | Equilíbrio entre esforço e recuperação |
| intenso | Descansado, boa frequência, pace melhorando |

## 📁 Estrutura

```
tensorflowjs-running-recommender/
├── index.html      interface (HTML + CSS) e carregamento do TensorFlow.js via CDN
├── app.js          dataset, normalização, modelo, treino e previsão
└── README.md
```

## 🚀 Como rodar

Não precisa de instalação:

1. Clone o repositório.
2. Abra o `index.html` no navegador.

Alguns navegadores bloqueiam scripts locais via `file://`. Nesse caso, use um servidor estático (por exemplo, a extensão Live Server do VS Code ou `npx http-server .`).

Depois do treino, os sliders ficam disponíveis e mostram a recomendação com a probabilidade de cada classe.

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
