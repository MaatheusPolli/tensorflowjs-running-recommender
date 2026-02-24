🏃 Recomendação de Treino de Corrida
Projeto acadêmico desenvolvido durante a pós-graduação em Engenharia de Software com IA Aplicada.
Uma rede neural simples, treinada no browser via TensorFlow.js, que recomenda a intensidade ideal de um treino de corrida com base nos dados do corredor.

🎯 Objetivo
Aplicar na prática os conceitos de redes neurais artificiais — normalização de dados, one-hot encoding, camadas densas, funções de ativação e treinamento supervisionado — usando um contexto real e pessoal.

🧠 Como funciona
A rede neural recebe 4 entradas e classifica o treino em uma de 3 categorias:
EntradaDescriçãoRangePaceRitmo de corrida (min/km)5:00 – 8:00DistânciaDistância planejada1 – 5 kmFrequência semanalDias de treino na semana1 – 7 diasNível de cansaçoCansaço acumulado (subjetivo)1 – 10
Saídas possíveis: leve · moderado · intenso
Arquitetura da rede
Entrada [4] → Dense(64, ReLU) → Dense(32, ReLU) → Saída(3, Softmax)

ReLU: filtra sinais negativos, deixando passar apenas o que é relevante
Softmax: converte os scores finais em probabilidades que somam 100%
Loss: categoricalCrossentropy — ideal para classificação com múltiplas classes
Optimizer: Adam — ajusta os pesos de forma eficiente com base no histórico de erros


📁 Estrutura do projeto
/
├── index.html   # Interface: estrutura HTML + estilos CSS
├── app.js       # Lógica: dataset, modelo, treino e predição
└── README.md

🚀 Como rodar
Não precisa de servidor ou instalação. Basta:

Clonar o repositório
Abrir o index.html diretamente no navegador

O modelo é treinado automaticamente no browser ao carregar a página (~2 segundos). Após o treino, os sliders ficam disponíveis para uso.
bashgit clone https://github.com/seu-usuario/seu-repositorio.git
cd seu-repositorio
# abra o index.html no navegador

Obs.: como o app.js é carregado via <script src>, alguns navegadores bloqueiam isso com file://. Se isso acontecer, use uma extensão como Live Server no VS Code.


📊 Dataset
21 exemplos balanceados (7 por classe), criados com base no perfil de um corredor iniciante (até 5km, pace ~7min/km):
ClassePerfilleveCansaço alto, pace lento, pouca frequênciamoderadoEquilíbrio entre esforço e recuperaçãointensoDescansado, boa frequência, pace melhorando

🛠 Tecnologias

TensorFlow.js — treinamento e inferência no browser
HTML + CSS + JavaScript puro — sem frameworks
Fontes: Bebas Neue + IBM Plex Mono via Google Fonts


📚 Contexto acadêmico
Desenvolvido como exercício prático da disciplina de IA Aplicada, com o objetivo de entender na prática:

Pré-processamento de dados (normalização min-max)
Codificação de labels (one-hot encoding)
Construção de redes neurais com camadas densas
Treinamento supervisionado com dataset pequeno
Deploy de modelos diretamente no browser
