# 📊 Sistema de Gestão de Demandas N2

![Status do Projeto](https://img.shields.io/badge/Status-Em%20Produção-success)
![Versão](https://img.shields.io/badge/Versão-1.0.0-blue)

## 🎯 O que é este projeto?
Este é um painel completo e responsivo para gestão de tickets de nível 2 (N2), desenhado para organizar o fluxo de trabalho, medir produtividade e facilitar a comunicação entre diferentes setores da empresa. Ele substitui planilhas manuais por um sistema em tempo real, seguro e com geração de relatórios de performance.

---

## 🚀 Como o Sistema Funciona (Funcionalidades)

*   **Separação por Setores:** Abas isoladas (Portabilidade, CRM, Diretoria, Retenção, Comercial e Relacionamento). O que acontece num setor não interfere no outro.
*   **Controle de Acessos Inteligente:** O sistema identifica quem fez login e esconde módulos, abas e cartões de setores aos quais o utilizador não tem permissão.
*   **Dashboard em Tempo Real:** Indicadores visuais na página inicial atualizam automaticamente a contagem de tickets em aberto e impedidos por setor.
*   **Gestão de Tickets (Cards):** 
    *   Criação de demandas com possibilidade de anexar imagens/documentos.
    *   Definição de prazos de SLA.
    *   Captura de cards por analistas N2.
    *   Workflow de status: `Aberto` ➔ `Em Andamento` ➔ `Impedido` ➔ `Concluído`.
*   **Chat Interno Integrado:** Histórico de comentários isolado dentro de cada ticket, atualizado de forma inteligente sem "piscar" a tela.
*   **Relatórios Avançados (PDF):** Geração de relatórios de produtividade em PDF contendo:
    *   Gráficos Gauge (desempenho percentual por setor).
    *   Gráficos de Barras (produtividade por analista N2).
    *   Tabelas de SLA e tempo médio de resolução.

## 🛠️ Tecnologias Utilizadas

*   **Frontend:** HTML5, CSS3, JavaScript (Vanilla).
*   **Backend / Banco de Dados:** [Supabase](https://supabase.com/) (PostgreSQL + Storage + Auth).
*   **Bibliotecas Externas:** 
    *   [Chart.js](https://www.chartjs.org/) (Gráficos no relatório).
    *   [jsPDF](https://parall.ax/products/jspdf) & [jsPDF-AutoTable](https://github.com/simonbengtsson/jsPDF-AutoTable) (Exportação de relatórios).

## ⚙️ Como Instalar e Configurar

1. **Configurar o Supabase:**
   * Crie um novo projeto no Supabase.
   * Vá ao **SQL Editor** e rode o script de criação das tabelas (fornecido abaixo).
   * Vá ao menu **Storage** e crie um bucket chamado `anexos` (configure-o como público, se necessário).
2. **Conectar o Frontend:**
   * Abra o ficheiro `script.js`.
   * Substitua as credenciais nas variáveis `SUPABASE_URL` e `SUPABASE_KEY` pelas chaves do seu projeto.
3. **Gerir Utilizadores:**
   * Crie os utilizadores no painel de **Authentication** do Supabase.
   * Defina os módulos permitidos para cada um na tabela `usuarios`.

## 📂 Estrutura de Arquivos

Para facilitar a manutenção, o projeto está dividido de forma simples:

```text
/
├── index.html       # Estrutura principal do painel, modais e abas
├── style.css        # Estilização completa, cores, responsividade e visual dos cards
├── script.js        # Lógica de negócio, integração com Supabase, gráficos e PDF
└── README.md        # Documentação do projeto
