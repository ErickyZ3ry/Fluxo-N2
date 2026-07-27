document.addEventListener('DOMContentLoaded', () => {
    
    // ==========================================
    // 1. SUPABASE E VARIÁVEIS GLOBAIS
    // ==========================================
    // Ativa o calendário Flatpickr em português e no formato DD/MM/YYYY
    flatpickr(".input-calendario", {
        dateFormat: "d/m/Y",
        locale: "pt",
        allowInput: true
    });
    const supabaseUrl = 'https://xvhnjdvhimwmgwuouhib.supabase.co'; 
    const supabaseKey = 'sb_publishable_ZurAJlfklEeDR4Er9ZeBgg_7MFEyYni'; 
    const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);

    let usuarioAtual = null;
    let lineChartObj = null;
    let doughnutChartObj = null;
    let barChartObj = null;

    // ==========================================
    // 1.5 EFEITO DO FUNDO DE VÍDEO INTERATIVO
    // ==========================================
    const videoContainer = document.getElementById('video-bg-container');
    const videoOverlay = document.getElementById('video-overlay');

    if (videoContainer && videoOverlay) {
        document.addEventListener('mousemove', (e) => {
            const x = e.clientX;
            const y = e.clientY;
            const winWidth = window.innerWidth;
            const winHeight = window.innerHeight;

            // Move as estrelas na direção oposta ao rato (Parallax)
            const moveX = ((x / winWidth) - 0.5) * -40; 
            const moveY = ((y / winHeight) - 0.5) * -40;
            videoContainer.style.transform = `translate(${moveX}px, ${moveY}px)`;

            // NOVO: Efeito Lanterna inteligente (Muda conforme o tema)
            const isLight = document.body.classList.contains('light-theme');
            if (isLight) {
                // Modo Claro: Película branca/gelo
                videoOverlay.style.background = `radial-gradient(circle 500px at ${x}px ${y}px, rgba(255, 255, 255, 0.3), rgba(255, 255, 255, 0.9))`;
            } else {
                // Modo Escuro: Película noite profunda
                videoOverlay.style.background = `radial-gradient(circle 500px at ${x}px ${y}px, rgba(15, 23, 42, 0.1), rgba(15, 23, 42, 0.9))`;
            }
        });
    }

    // ==========================================
    // 2. FUNÇÕES DE NAVEGAÇÃO SPA
    // ==========================================
    const appLayout = document.getElementById('app-layout');
    const formLogin = document.getElementById('form-login');

    function iniciarSistema(usuario) {
        document.getElementById('login-screen').style.display = 'none';
        appLayout.style.display = 'flex'; 

        document.getElementById('perfil-nome').textContent = usuario.nome;
        document.getElementById('perfil-papel').textContent = usuario.papel;
        document.querySelector('.avatar').textContent = usuario.nome.charAt(0);

        const menuGestao = document.getElementById('menu-gestao');
        if(menuGestao) menuGestao.style.display = (usuario.papel === 'Gestor') ? 'block' : 'none';

        document.querySelectorAll('.menu li a').forEach(link => {
            const target = link.getAttribute('data-target');
            link.parentElement.style.display = usuario.abas_permitidas.includes(target) ? 'block' : 'none';
        });

        if (usuario.papel === 'Suporte N2') {
            document.querySelectorAll('.form-area').forEach(el => el.style.display = 'none');
            document.querySelectorAll('.side-panel').forEach(el => el.style.width = '100%');
        } else {
            document.querySelectorAll('.form-area').forEach(el => el.style.display = 'block');
            document.querySelectorAll('.side-panel').forEach(el => el.style.width = ''); // Retorna ao padrão do CSS
        }

        if(usuario.abas_permitidas.length > 0) abrirAba(usuario.abas_permitidas[0]);

        if (usuario.papel === 'Gestor') carregarUsuarios();
        recarregarTodosOsCards();
        carregarDashboard();
        if (window.carregarFilaN2) window.carregarFilaN2();
    }

    function abrirAba(target) {
        document.querySelectorAll('.menu li').forEach(li => li.classList.remove('active'));
        const activeLink = document.querySelector(`.menu li a[data-target="${target}"]`);
        if (activeLink) activeLink.parentElement.classList.add('active');
        
        document.querySelectorAll('.view').forEach(view => view.classList.remove('active-view'));
        const viewEl = document.getElementById(target);
        if (viewEl) viewEl.classList.add('active-view');
        
        if(target === 'monitoramento' && window.carregarFilaN2) window.carregarFilaN2();
        if(target === 'dashboard') carregarDashboard();
    }

    document.querySelectorAll('.menu li a').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            abrirAba(e.currentTarget.getAttribute('data-target'));
        });
    });

    document.getElementById('toggle-sidebar').addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('collapsed');
    });

    // ==========================================
    // 3. LOGIN MANUAL E SAIR
    // ==========================================
    if (formLogin) {
        formLogin.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email-login').value;
            const senha = document.getElementById('senha-login').value;
            const btnLogin = formLogin.querySelector('button');
            btnLogin.textContent = 'A autenticar...';

            try {
                const { data: usuario, error } = await supabase.from('usuarios').select('*').eq('email', email).eq('senha', senha).single(); 
                if (error || !usuario) { btnLogin.textContent = 'Entrar no Sistema'; return alert('Credenciais inválidas!'); }
                localStorage.setItem('gestaoN2_user', JSON.stringify(usuario));
                usuarioAtual = usuario;
                iniciarSistema(usuario);
            } catch (err) { alert('Erro no servidor.'); btnLogin.textContent = 'Entrar no Sistema'; }
        });
    }

    document.getElementById('btn-logout')?.addEventListener('click', () => {
        localStorage.removeItem('gestaoN2_user'); window.location.reload();
    });

    // ==========================================
    // 4. MÓDULO DE DASHBOARD E EXPORTAÇÃO CSV
    // ==========================================
    function obterSetoresPermitidos() {
        if (!usuarioAtual) return [];
        if (usuarioAtual.papel === 'Gestor') return 'TODOS';
        
        const setores = [];
        if (usuarioAtual.abas_permitidas.includes('solicitacao-comercial')) setores.push('COMERCIAL');
        if (usuarioAtual.abas_permitidas.includes('solicitacao-retencao')) setores.push('RETENCAO');
        if (usuarioAtual.abas_permitidas.includes('solicitacao-relacionamento')) setores.push('RELACIONAMENTO');
        if (usuarioAtual.abas_permitidas.includes('solicitacao-crm')) setores.push('CRM');
        if (usuarioAtual.abas_permitidas.includes('solicitacao-portabilidade')) setores.push('PORTABILIDADE');
        return setores;
    }

    async function carregarDashboard() {
        const { data: demandas, error } = await supabase.from('demandas').select('*');
        if (error || !demandas) return;

        const setoresPermitidos = obterSetoresPermitidos();
        
        // Exibe ou oculta os cards de Fila (Monitorização em Tempo Real)
        const exibirCard = (id, setor) => {
            const el = document.getElementById(id);
            if (el && el.parentElement) {
                el.parentElement.style.display = (setoresPermitidos === 'TODOS' || setoresPermitidos.includes(setor)) ? 'flex' : 'none';
            }
        };

        exibirCard('dash-abertos-comercial', 'COMERCIAL');
        exibirCard('dash-abertos-retencao', 'RETENCAO');
        exibirCard('dash-abertos-relacionamento', 'RELACIONAMENTO');
        exibirCard('dash-abertos-crm', 'CRM');
        exibirCard('dash-abertos-portabilidade', 'PORTABILIDADE');

        const demandasFiltradas = setoresPermitidos === 'TODOS' 
            ? demandas 
            : demandas.filter(dem => setoresPermitidos.includes(dem.setor));

        const inputInicio = document.getElementById('dash-data-inicio');
        const inputFim = document.getElementById('dash-data-fim');

        let dataInicio = new Date(); let dataFim = new Date();

        if (!inputInicio.value || !inputFim.value) {
            dataInicio.setDate(dataInicio.getDate() - 6);
            inputInicio.value = dataInicio.toISOString().split('T')[0];
            inputFim.value = dataFim.toISOString().split('T')[0];
        } else {
            dataInicio = new Date(`${inputInicio.value}T00:00:00`);
            dataFim = new Date(`${inputFim.value}T23:59:59`);
        }

        let periodLabels = []; let criadosPorDia = []; let resolvidosPorDia = [];
        let tempDate = new Date(dataInicio);
        while (tempDate <= dataFim) {
            periodLabels.push(`${tempDate.getDate().toString().padStart(2, '0')}/${(tempDate.getMonth()+1).toString().padStart(2, '0')}`);
            criadosPorDia.push(0); resolvidosPorDia.push(0);
            tempDate.setDate(tempDate.getDate() + 1);
            if(periodLabels.length > 60) break;
        }

        let hoje = 0, semana = 0, mes = 0, pendentes = 0;
        let pComercial = 0, pRetencao = 0, pRelacionamento = 0, pCrm = 0, pPortabilidade = 0, impedidos = 0;
        let n2Ranking = {};
        let setoresCount = { COMERCIAL: 0, RETENCAO: 0, RELACIONAMENTO: 0, CRM: 0, PORTABILIDADE: 0 };

        const now = new Date();
        const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const startOfWeek = new Date(now).setHours(0,0,0,0) - (now.getDay() * 86400000);
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

        demandasFiltradas.forEach(dem => {
            const dataDemanda = new Date(dem.criado_em).getTime(); 
            const dataFormatada = new Date(dem.criado_em);
            const labelDia = `${dataFormatada.getDate().toString().padStart(2, '0')}/${(dataFormatada.getMonth()+1).toString().padStart(2, '0')}`;
            const indexDia = periodLabels.indexOf(labelDia);

            if (dem.status === 'CONCLUIDO') {
                if (dataDemanda >= startOfDay) hoje++;
                if (dataDemanda >= startOfWeek) semana++;
                if (dataDemanda >= startOfMonth) mes++;
            } else {
                pendentes++;
                if (dem.status === 'IMPEDIDO') impedidos++;
                else {
                    if (dem.setor === 'COMERCIAL') pComercial++;
                    if (dem.setor === 'RETENCAO') pRetencao++;
                    if (dem.setor === 'RELACIONAMENTO') pRelacionamento++;
                    if (dem.setor === 'CRM') pCrm++;
                    if (dem.setor === 'PORTABILIDADE') pPortabilidade++;
                }
            }

            if (dataDemanda >= dataInicio.getTime() && dataDemanda <= dataFim.getTime()) {
                if (indexDia !== -1) criadosPorDia[indexDia]++;
                if (setoresCount[dem.setor] !== undefined) setoresCount[dem.setor]++;

                if (dem.status === 'CONCLUIDO') {
                    if (indexDia !== -1) resolvidosPorDia[indexDia]++;
                    if (dem.colaborador_n2 && dem.colaborador_n2 !== 'Aguardando captura') {
                        n2Ranking[dem.colaborador_n2] = (n2Ranking[dem.colaborador_n2] || 0) + 1;
                    }
                }
            }
        });

        document.getElementById('dash-hoje').textContent = hoje;
        document.getElementById('dash-semana').textContent = semana;
        document.getElementById('dash-mes').textContent = mes;
        document.getElementById('dash-pendentes').textContent = pendentes;
        document.getElementById('dash-abertos-comercial').textContent = pComercial;
        document.getElementById('dash-abertos-retencao').textContent = pRetencao;
        document.getElementById('dash-abertos-relacionamento').textContent = pRelacionamento;
        document.getElementById('dash-abertos-crm').textContent = pCrm;
        document.getElementById('dash-abertos-portabilidade').textContent = pPortabilidade;
        document.getElementById('dash-impedidos').textContent = impedidos;

        if (lineChartObj) lineChartObj.destroy();
        if (doughnutChartObj) doughnutChartObj.destroy();
        if (barChartObj) barChartObj.destroy();

        const canvasLine = document.getElementById('lineChart');
        if(canvasLine) {
            const ctxLine = canvasLine.getContext('2d');
            let gradBlue = ctxLine.createLinearGradient(0, 0, 0, 400); gradBlue.addColorStop(0, 'rgba(54, 162, 235, 0.5)'); gradBlue.addColorStop(1, 'rgba(54, 162, 235, 0.0)');
            let gradPurple = ctxLine.createLinearGradient(0, 0, 0, 400); gradPurple.addColorStop(0, 'rgba(217, 70, 239, 0.5)'); gradPurple.addColorStop(1, 'rgba(217, 70, 239, 0.0)');
            Chart.defaults.color = '#8b8b9e';
            lineChartObj = new Chart(ctxLine, {
                type: 'line',
                data: { labels: periodLabels, datasets: [
                    { label: 'Resolvidos', data: resolvidosPorDia, borderColor: '#06b6d4', backgroundColor: gradBlue, borderWidth: 2, tension: 0.4, fill: true, pointBackgroundColor: '#06b6d4' },
                    { label: 'Criados', data: criadosPorDia, borderColor: '#d946ef', backgroundColor: gradPurple, borderWidth: 2, borderDash: [5, 5], tension: 0.4, fill: true, pointBackgroundColor: '#d946ef' }
                ]},
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top', labels: { color: '#fff' } } }, scales: { x: { grid: { color: 'rgba(255,255,255,0.05)' } }, y: { grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true } } }
            });
        }

        const canvasDoughnut = document.getElementById('doughnutChart');
        if(canvasDoughnut) {
            const ctxDoughnut = canvasDoughnut.getContext('2d');
            let chartLabels = []; let chartData = []; let chartColors = [];

            if (setoresPermitidos === 'TODOS' || setoresPermitidos.includes('COMERCIAL')) { chartLabels.push('Comercial'); chartData.push(setoresCount.COMERCIAL); chartColors.push('#3b82f6'); }
            if (setoresPermitidos === 'TODOS' || setoresPermitidos.includes('RETENCAO')) { chartLabels.push('Retenção'); chartData.push(setoresCount.RETENCAO); chartColors.push('#f59e0b'); }
            if (setoresPermitidos === 'TODOS' || setoresPermitidos.includes('RELACIONAMENTO')) { chartLabels.push('Relacionamento'); chartData.push(setoresCount.RELACIONAMENTO); chartColors.push('#10b981'); }
            if (setoresPermitidos === 'TODOS' || setoresPermitidos.includes('CRM')) { chartLabels.push('CRM'); chartData.push(setoresCount.CRM); chartColors.push('#8b5cf6'); }
            if (setoresPermitidos === 'TODOS' || setoresPermitidos.includes('PORTABILIDADE')) { chartLabels.push('Portabilidade'); chartData.push(setoresCount.PORTABILIDADE); chartColors.push('#14b8a6'); }

            if (chartData.reduce((a, b) => a + b, 0) === 0) {
                chartLabels = ['Sem Demandas']; chartData = [1]; chartColors = ['#3f415c'];
            }

            doughnutChartObj = new Chart(ctxDoughnut, {
                type: 'doughnut',
                data: { labels: chartLabels, datasets: [{ data: chartData, backgroundColor: chartColors, borderWidth: 0, hoverOffset: 4 }] },
                options: { responsive: true, maintainAspectRatio: false, cutout: '70%', plugins: { legend: { position: 'right', labels: { color: '#fff', padding: 15 } } } }
            });
        }

        const canvasBar = document.getElementById('barChart');
        if(canvasBar) {
            const ctxBar = canvasBar.getContext('2d');
            let nomesN2 = Object.keys(n2Ranking); let pontosN2 = Object.values(n2Ranking);
            let gradBar = ctxBar.createLinearGradient(0, 0, 0, 400); gradBar.addColorStop(0, '#06b6d4'); gradBar.addColorStop(1, '#8b5cf6');
            barChartObj = new Chart(ctxBar, {
                type: 'bar',
                data: { labels: nomesN2.length > 0 ? nomesN2 : ['Sem Dados'], datasets: [{ label: 'Tickets Concluídos', data: pontosN2.length > 0 ? pontosN2 : [0], backgroundColor: gradBar, borderRadius: 4, barThickness: 15 }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true, ticks: { stepSize: 1 } } } }
            });
        }
    }

    document.getElementById('btn-filtrar-dash')?.addEventListener('click', carregarDashboard);
    document.getElementById('btn-limpar-dash')?.addEventListener('click', () => { document.getElementById('dash-data-inicio').value = ''; document.getElementById('dash-data-fim').value = ''; carregarDashboard(); });

    // Download CSV (Relatório Excel)
    document.getElementById('btn-exportar-csv')?.addEventListener('click', async () => {
        const btn = document.getElementById('btn-exportar-csv');
        btn.textContent = 'A gerar...'; btn.disabled = true;

        const inputInicio = document.getElementById('dash-data-inicio').value;
        const inputFim = document.getElementById('dash-data-fim').value;
        const dataInicio = new Date(`${inputInicio}T00:00:00`).getTime();
        const dataFim = new Date(`${inputFim}T23:59:59`).getTime();

        const { data: demandas } = await supabase.from('demandas').select('*').order('criado_em', { ascending: false });
        
        const setoresPermitidos = obterSetoresPermitidos();
        const demandasFiltradas = setoresPermitidos === 'TODOS' 
            ? demandas 
            : demandas.filter(dem => setoresPermitidos.includes(dem.setor));
        
        let csvContent = "Ticket;Setor;Cliente;Titulo;Status;Colaborador_N2;Data_Criacao;Prazo_Limite;Historico_Fechamento\n";

        demandasFiltradas.forEach(d => {
            const dataDemanda = new Date(d.criado_em).getTime();
            if (dataDemanda >= dataInicio && dataDemanda <= dataFim) {
                let historico = (d.comentario || '').replace(/;/g, ' ').replace(/\n/g, ' - ');
                let titulo = (d.titulo || '').replace(/;/g, ' ');
                let cliente = (d.cliente || '').replace(/;/g, ' ');
                let dataCriado = new Date(d.criado_em).toLocaleString('pt-PT');
                let prazo = d.prazo_limite ? new Date(d.prazo_limite).toLocaleString('pt-PT') : 'Sem Prazo';

                csvContent += `${d.codigo_ticket};${d.setor};${cliente};${titulo};${d.status};${d.colaborador_n2};${dataCriado};${prazo};${historico}\n`;
            }
        });

        const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' }); 
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `Relatorio_N2_${inputInicio}_a_${inputFim}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        btn.textContent = '⬇ Baixar Relatório (Excel)'; btn.disabled = false;
    });

    // ==========================================
    // 5. GESTÃO DE UTILIZADORES
    // ==========================================
    const formNovoUsuario = document.getElementById('form-novo-usuario');
    const selectPapel = document.getElementById('novo-papel');

    async function carregarUsuarios() {
        const tbody = document.querySelector('#tabela-usuarios tbody');
        if (!tbody) return;
        const { data: usuarios } = await supabase.from('usuarios').select('*').order('nome');
        tbody.innerHTML = ''; 
        if(usuarios) {
            usuarios.forEach(u => {
                tbody.innerHTML += `<tr>
                    <td><strong>${u.nome}</strong></td><td>${u.email}</td><td><span class="badge badge-info">${u.papel}</span></td><td>${u.senha}</td>
                    <td>
                        <button class="btn-action btn-edit" onclick="editarUsuario('${u.id}')">Editar</button>
                        <button class="btn-action btn-delete" onclick="deletarUsuario('${u.id}')">Eliminar</button>
                    </td>
                </tr>`;
            });
        }
    }

    window.deletarUsuario = async (id) => { if(confirm(`Eliminar este acesso?`)) { await supabase.from('usuarios').delete().eq('id', id); carregarUsuarios(); } };

    window.editarUsuario = async (id) => {
        try {
            const { data: u, error } = await supabase.from('usuarios').select('*').eq('id', id).single();
            if (error) throw error;
            document.getElementById('edit-usuario-id').value = u.id; document.getElementById('novo-nome').value = u.nome; document.getElementById('novo-email').value = u.email; document.getElementById('novo-senha').value = u.senha; document.getElementById('novo-papel').value = u.papel;
            document.querySelectorAll('#checkboxes-abas input:not(:disabled)').forEach(cb => cb.checked = false); document.querySelectorAll('#checkboxes-permissoes input').forEach(cb => cb.checked = false);
            u.abas_permitidas.forEach(val => { const cb = document.querySelector(`#checkboxes-abas input[value="${val}"]`); if (cb) cb.checked = true; });
            u.permissoes.forEach(val => { const cb = document.querySelector(`#checkboxes-permissoes input[value="${val}"]`); if (cb) cb.checked = true; });
            document.getElementById('btn-criar-usuario').textContent = 'Salvar Alterações'; document.getElementById('btn-cancelar-edicao').style.display = 'inline-block'; document.getElementById('form-novo-usuario').scrollIntoView({behavior: 'smooth'});
        } catch (err) { alert('Erro ao buscar utilizador.'); }
    };

    document.getElementById('btn-cancelar-edicao')?.addEventListener('click', () => { document.getElementById('form-novo-usuario').reset(); document.getElementById('edit-usuario-id').value = ''; document.getElementById('btn-criar-usuario').textContent = 'Salvar Utilizador'; document.getElementById('btn-cancelar-edicao').style.display = 'none'; document.querySelectorAll('#checkboxes-abas input:not(:disabled)').forEach(cb => cb.checked = false); document.querySelectorAll('#checkboxes-permissoes input').forEach(cb => cb.checked = false); });

    function aplicarPreset(abas, permissoes) {
        document.querySelectorAll('#checkboxes-abas input:not(:disabled)').forEach(cb => cb.checked = false); document.querySelectorAll('#checkboxes-permissoes input').forEach(cb => cb.checked = false);
        abas.forEach(val => { const cb = document.querySelector(`#checkboxes-abas input[value="${val}"]`); if(cb) cb.checked = true; }); permissoes.forEach(val => { const cb = document.querySelector(`#checkboxes-permissoes input[value="${val}"]`); if(cb) cb.checked = true; });
    }

    if(selectPapel) {
        selectPapel.addEventListener('change', (e) => {
            const papel = e.target.value;
            if (papel === 'Supervisor') aplicarPreset(['solicitacao-retencao', 'solicitacao-comercial', 'solicitacao-relacionamento', 'solicitacao-crm', 'solicitacao-portabilidade', 'monitoramento'], ['criar_chamado', 'comentar']);
            else if (papel === 'Suporte N2') aplicarPreset(['solicitacao-retencao', 'solicitacao-comercial', 'solicitacao-relacionamento', 'solicitacao-crm', 'solicitacao-portabilidade', 'monitoramento'], ['comentar', 'concluir_chamado']);
            else if (papel === 'Gestor') aplicarPreset(['solicitacao-retencao', 'solicitacao-comercial', 'solicitacao-relacionamento', 'solicitacao-crm', 'solicitacao-portabilidade', 'monitoramento', 'gestao-usuarios'], ['criar_chamado', 'comentar', 'concluir_chamado', 'gerenciar_usuarios']);
        });
    }

    if (formNovoUsuario) {
        formNovoUsuario.addEventListener('submit', async (e) => {
            e.preventDefault(); const btnSalvar = document.getElementById('btn-criar-usuario'); btnSalvar.disabled = true; const idEdit = document.getElementById('edit-usuario-id').value; 
            const dados = { nome: document.getElementById('novo-nome').value, email: document.getElementById('novo-email').value, senha: document.getElementById('novo-senha').value, papel: document.getElementById('novo-papel').value, abas_permitidas: ['dashboard'], permissoes: [] };
            document.querySelectorAll('#checkboxes-abas input:checked:not(:disabled)').forEach(cb => dados.abas_permitidas.push(cb.value)); document.querySelectorAll('#checkboxes-permissoes input:checked').forEach(cb => dados.permissoes.push(cb.value));
            try {
                if (idEdit) { const { error } = await supabase.from('usuarios').update(dados).eq('id', idEdit); if (error && error.code === '23505') throw new Error('E-mail já está em uso!'); alert('Utilizador atualizado!'); } 
                else { const { error } = await supabase.from('usuarios').insert([dados]); if (error && error.code === '23505') throw new Error('E-mail já registado!'); alert('Utilizador criado com sucesso!'); }
                document.getElementById('btn-cancelar-edicao').click(); carregarUsuarios(); 
            } catch (err) { alert(err.message || 'Erro ao salvar.'); } finally { btnSalvar.disabled = false; }
        });
    }

    // ==========================================
    // 6. CARREGAMENTO DE DEMANDAS E ANEXOS
    // ==========================================
    async function carregarDemandasPorSetor(setor, idListaAberta) {
        const listaAberta = document.getElementById(idListaAberta);
        const listaConcluida = document.getElementById(idListaAberta + '-concluidas');
        if (!listaAberta) return;
        
        const { data: demandas } = await supabase.from('demandas').select('*').eq('setor', setor).order('criado_em', { ascending: false });
        
        listaAberta.innerHTML = ''; if(listaConcluida) listaConcluida.innerHTML = '';
        const demandasFiltradas = (demandas || []).filter(dem => { if (usuarioAtual.papel === 'Suporte N2') return dem.colaborador_n2 === usuarioAtual.nome; return true; });
        let abertas = 0, concluidas = 0;

        demandasFiltradas.forEach(dem => {
            const card = document.createElement('div'); card.className = 'demanda-card demanda-row'; if (dem.status === 'CONCLUIDO') card.classList.add('card-concluido');
            card.dataset.criadoEm = dem.criado_em; card.dataset.prazoLimite = dem.prazo_limite; card.dataset.status = dem.status;
            let prazoStr = dem.prazo_limite ? new Date(dem.prazo_limite).toLocaleDateString('pt-PT') : "SLA 3h"; let botoesCard = '';
            
            if (usuarioAtual.papel === 'Supervisor' || usuarioAtual.papel === 'Gestor') {
                botoesCard += `<button class="btn-action btn-edit" style="padding: 2px 6px; font-size: 10px; margin-right: 5px;" onclick="abrirModalEditarDemanda('${dem.id}')">Editar</button>`;
                if (dem.status !== 'CONCLUIDO') { botoesCard += `<button class="btn-action btn-delete" style="padding: 2px 6px; font-size: 10px;" onclick="deletarDemanda('${dem.id}')">Excluir</button>`; }
            } else if (usuarioAtual.papel === 'Suporte N2') {
                if (dem.status !== 'CONCLUIDO') { botoesCard += `<button class="btn-action btn-primary" style="padding: 2px 6px; font-size: 10px;" onclick="abrirModalTicket('${dem.id}', '${dem.codigo_ticket}', '${dem.status}')">Atualizar Status</button>`; }
            }
            
            let chatHtml = '';
            if (dem.status !== 'CONCLUIDO') { 
                chatHtml = `<div style="display: flex; gap: 8px; margin-top: 8px;"><input type="text" id="chat-input-${dem.id}" placeholder="Responder ao chat..." style="flex: 1; padding: 4px 8px; background: rgba(0,0,0,0.2); color: #fff; border: 1px solid rgba(255,255,255,0.2); border-radius: 4px; font-size: 11px;"><button onclick="enviarComentarioChat('${dem.id}')" style="padding: 4px 8px; background: var(--primary-color); color: #fff; border: none; border-radius: 4px; cursor: pointer; font-size: 11px;">Enviar</button></div>`; 
            }
            let badgeClass = dem.status === 'CONCLUIDO' ? 'badge-success' : 'badge-warning';

            // Exibição da miniatura da imagem anexada
            let anexoHtml = '';
            if (dem.anexo_url) {
                anexoHtml = `
                <div style="margin-top: 10px;">
                    <strong style="font-size: 11px; color: #ccc;">Anexo:</strong><br>
                    <a href="${dem.anexo_url}" target="_blank" title="Clique para ver em tamanho real">
                        <img src="${dem.anexo_url}" style="max-width: 100%; max-height: 120px; border-radius: 4px; border: 1px solid rgba(255,255,255,0.2); margin-top: 5px; cursor: pointer; transition: 0.2s;">
                    </a>
                </div>`;
            }

            card.innerHTML = `
            
                <div class="card-header" style="align-items: center;">
                    <div><span class="status-dot"></span> #${dem.codigo_ticket}</div>
                    <div style="display:flex; align-items:center; gap: 6px;">${botoesCard}<span class="badge ${badgeClass}">${dem.status}</span></div>
                </div>
                <div class="card-body">
                    <p><strong>Cliente:</strong> ${dem.cliente}</p>
                    <p><strong>Título:</strong> ${dem.titulo}</p>
                    <p style="font-size: 11px; color: ${dem.status === 'CONCLUIDO' ? '#4ade80' : '#f87171'};"><strong>Prazo:</strong> ${prazoStr}</p>
                    ${anexoHtml}
                    <div style="margin-top: 10px; padding-top: 10px; border-top: 1px dashed rgba(255,255,255,0.1);">
    <p style="font-size: 12px; color: #8e75ff; word-wrap: break-word;"><strong>Descrição:</strong> ${dem.descricao || 'Sem descrição fornecida.'}</p>
</div>
                </div>
                <div class="card-footer">
                    <span><strong>N2 Responsável:</strong> ${dem.colaborador_n2}</span>
                    <div class="chat-historico">${dem.comentario}</div>
                    ${chatHtml}
                </div>`;

            if (dem.status === 'CONCLUIDO' && listaConcluida) { listaConcluida.appendChild(card); concluidas++; } else { listaAberta.appendChild(card); abertas++; }
        });
        if(abertas === 0) listaAberta.innerHTML = '<p style="text-align:center; color:#94a3b8; font-size:13px; margin-top:10px;">Fila vazia.</p>'; if(listaConcluida && concluidas === 0) listaConcluida.innerHTML = '<p style="text-align:center; color:#94a3b8; font-size:13px; margin-top:10px;">Nenhuma concluída.</p>';
        calcularSLADinamico();
    }
    

    function recarregarTodosOsCards() {
        carregarDemandasPorSetor('COMERCIAL', 'lista-demandas-comercial');
        carregarDemandasPorSetor('RETENCAO', 'lista-demandas-retencao');
        carregarDemandasPorSetor('RELACIONAMENTO', 'lista-demandas-relacionamento');
        carregarDemandasPorSetor('CRM', 'lista-demandas-crm');
        carregarDemandasPorSetor('PORTABILIDADE', 'lista-demandas-portabilidade');
        carregarDemandasPorSetor('DIRETORIA', 'lista-demandas-diretoria');
    }

    // ==========================================
    // 7. ENVIO DE FORMULÁRIOS (COM UPLOAD E TRATAMENTO DE ERRO)
    // ==========================================
    window.enviarComentarioChat = async (id) => {
        const inputEl = document.getElementById(`chat-input-${id}`); const novoComentario = inputEl.value; if(!novoComentario.trim()) return; inputEl.disabled = true;
        const { data: dem } = await supabase.from('demandas').select('comentario').eq('id', id).single(); let historico = dem.comentario; const agora = new Date().toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' });
        const linha = `\n[${agora} - ${usuarioAtual.nome}]: ${novoComentario}`; historico = (historico === 'Sem comentários ainda.') ? linha.trim() : historico + linha;
        await supabase.from('demandas').update({ comentario: historico }).eq('id', id); recarregarTodosOsCards(); if(window.carregarFilaN2) window.carregarFilaN2();
    };

    window.deletarDemanda = async (id) => { if(confirm('Excluir permanentemente?')) { await supabase.from('demandas').delete().eq('id', id); recarregarTodosOsCards(); carregarDashboard(); if(window.carregarFilaN2) window.carregarFilaN2(); } };

    window.abrirModalEditarDemanda = async (id) => {
        try { const { data: dem, error } = await supabase.from('demandas').select('*').eq('id', id).single(); if (error) throw error; document.getElementById('edit-demanda-id').value = dem.id; document.getElementById('edit-demanda-cliente').value = dem.cliente; document.getElementById('edit-demanda-titulo').value = dem.titulo; document.getElementById('edit-demanda-prazo').value = dem.prazo_limite ? dem.prazo_limite.split('T')[0] : ''; document.getElementById('modal-editar-demanda').classList.add('active'); } catch (err) { alert('Erro ao procurar dados.'); }
    };
    document.getElementById('btn-fechar-modal-editar')?.addEventListener('click', () => document.getElementById('modal-editar-demanda').classList.remove('active'));
   document.getElementById('btn-salvar-modal-editar')?.addEventListener('click', async () => {
        const id = document.getElementById('edit-demanda-id').value; 
        const cliente = document.getElementById('edit-demanda-cliente').value; 
        const titulo = document.getElementById('edit-demanda-titulo').value; 
        const dataSelecionada = document.getElementById('edit-demanda-prazo').value; 
        
        let prazoLimite = null; 
        if (dataSelecionada) {
            const partes = dataSelecionada.split('/');
            if(partes.length === 3) prazoLimite = new Date(`${partes[2]}-${partes[1]}-${partes[0]}T23:59:59`).toISOString();
        }
        
        await supabase.from('demandas').update({ cliente, titulo, prazo_limite: prazoLimite }).eq('id', id); 
        document.getElementById('modal-editar-demanda').classList.remove('active'); 
        recarregarTodosOsCards(); carregarDashboard(); if(window.carregarFilaN2) window.carregarFilaN2();
    });
    // Função que gere o envio dos 5 formulários
    function configurarForm(idForm, idBtn, setor, idLista) {
        const form = document.getElementById(idForm);
        if(!form) return;
        
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById(idBtn);
            btn.disabled = true; 
            btn.textContent = 'A enviar...';

            try {
                // Lógica do Prazo com o novo formato DD/MM/AAAA
                let prazoLimite = null;
                if (setor === 'COMERCIAL') {
                    const h = new Date(); h.setHours(h.getHours() + 3); prazoLimite = h.toISOString();
                } else {
                    const dataSelecionada = document.getElementById(`prazo-${setor.toLowerCase()}`).value;
                    if (dataSelecionada) {
                        // Divide "15/08/2026" em [15, 08, 2026]
                        const partes = dataSelecionada.split('/'); 
                        if (partes.length === 3) {
                            // Monta no formato que o banco de dados entende: AAAA-MM-DD
                            prazoLimite = new Date(`${partes[2]}-${partes[1]}-${partes[0]}T23:59:59`).toISOString();
                        }
                    }
                }
                // UPLOAD DA IMAGEM
                const fileInput = document.getElementById(`anexo-${setor.toLowerCase()}`);
                const file = fileInput ? fileInput.files[0] : null;
                let anexoUrl = null;

                if (file) {
                    btn.textContent = 'A anexar ficheiro...';
                    const fileExt = file.name.split('.').pop();
                    const fileName = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${fileExt}`;
                    
                    const { data, error } = await supabase.storage.from('anexos').upload(`${setor}/${fileName}`, file);
                    
                    if (error) throw new Error('Erro no upload da imagem: ' + error.message);
                    
                    const { data: publicData } = supabase.storage.from('anexos').getPublicUrl(`${setor}/${fileName}`);
                    anexoUrl = publicData.publicUrl;
                }

                btn.textContent = 'A gravar ticket...';

                const novaDemanda = {
                    setor: setor,
                    cliente: document.getElementById(`cliente-${setor.toLowerCase()}`).value,
                    titulo: document.getElementById(`titulo-${setor.toLowerCase()}`).value,
                    descricao: document.getElementById(`descricao-${setor.toLowerCase()}`).value,
                    prazo_limite: prazoLimite,
                    anexo_url: anexoUrl // Adiciona o link da imagem à base de dados
                };

                const { error: insertError } = await supabase.from('demandas').insert([novaDemanda]);
                
                if (insertError) throw new Error('Erro ao gravar na base de dados: ' + insertError.message);

                form.reset();
                recarregarTodosOsCards();
                carregarDashboard();
                if(window.carregarFilaN2) window.carregarFilaN2();
                const spanAnexo = form.querySelector('[id^="nome-arquivo-"]');
                if (spanAnexo) {
                spanAnexo.textContent = 'Nenhum ficheiro selecionado';
                }

            } catch (err) {
                console.error(err);
                alert('Atenção: ' + err.message);
            } finally {
                btn.disabled = false; 
                btn.textContent = 'Encaminhar Demanda';
            }
        });
    }

    configurarForm('form-comercial', 'btn-salvar-comercial', 'COMERCIAL', 'lista-demandas-comercial');
    configurarForm('form-retencao', 'btn-salvar-retencao', 'RETENCAO', 'lista-demandas-retencao');
    configurarForm('form-relacionamento', 'btn-salvar-relacionamento', 'RELACIONAMENTO', 'lista-demandas-relacionamento');
    configurarForm('form-crm', 'btn-salvar-crm', 'CRM', 'lista-demandas-crm');
    configurarForm('form-portabilidade', 'btn-salvar-portabilidade', 'PORTABILIDADE', 'lista-demandas-portabilidade');
    configurarForm('form-diretoria', 'btn-salvar-diretoria', 'DIRETORIA', 'lista-demandas-diretoria');

    // ==========================================
    // 8. FILA N2 E MODAL DE FECHO
    // ==========================================
    window.carregarFilaN2 = async () => {
        const tabelaFilaN2Body = document.querySelector('#tabela-fila-n2 tbody'); if (!tabelaFilaN2Body) return; const setorFiltro = document.getElementById('filtro-setor-n2').value;
        try {
            let query = supabase.from('demandas').select('*').order('criado_em', { ascending: true }).in('status', ['PENDENTE', 'EM_ANDAMENTO', 'IMPEDIDO']); if (setorFiltro !== 'TODOS') query = query.eq('setor', setorFiltro);
            const { data: fila } = await query; tabelaFilaN2Body.innerHTML = '';
            const filaFiltrada = (fila || []).filter(dem => { if (usuarioAtual.papel === 'Suporte N2') return dem.colaborador_n2 === 'Aguardando captura'; return true; });
            if (filaFiltrada.length === 0) { tabelaFilaN2Body.innerHTML = '<tr><td colspan="7" style="text-align:center;">Fila vazia ou sem tickets.</td></tr>'; return; }
            filaFiltrada.forEach(dem => {
                const tr = document.createElement('tr'); tr.className = 'demanda-row'; tr.dataset.criadoEm = dem.criado_em; tr.dataset.prazoLimite = dem.prazo_limite; tr.dataset.status = dem.status;
                let btnAcao = dem.colaborador_n2 === 'Aguardando captura' ? `<button class="btn-action btn-edit" onclick="assumirTicket('${dem.id}', '${dem.codigo_ticket}')">Assumir Ticket</button>` : `<span style="font-size: 12px; color: #3b82f6; font-weight: bold;">Em Atendimento</span>`;
                // Cria a variável de observação formatada para não quebrar a tabela
let observacoes = dem.comentario && dem.comentario !== 'Sem comentários ainda.' 
    ? dem.comentario.substring(0, 60) + '...' // Mostra um resumo
    : (dem.descricao ? dem.descricao.substring(0, 60) + '...' : 'Sem observações');

tr.innerHTML = `
    <td><span class="status-dot"></span></td>
    <td><strong>#${dem.codigo_ticket}</strong></td>
    <td>${dem.setor}</td>
    <td>${dem.cliente}</td>
    <td><span class="badge badge-warning">${dem.status}</span></td>
    <td><span style="font-size: 11px; color: #94a3b8; display: block; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${dem.comentario || dem.descricao}">${observacoes}</span></td>
    <td>${dem.colaborador_n2}</td>
    <td>${btnAcao}</td>
`;
                tabelaFilaN2Body.appendChild(tr);
            }); calcularSLADinamico();
        } catch (err) { console.error('Erro na fila'); }
    };
    document.getElementById('btn-filtrar-n2')?.addEventListener('click', window.carregarFilaN2);

    window.assumirTicket = async (id, ticketId) => { if(confirm(`Puxar ticket #${ticketId}?`)) { await supabase.from('demandas').update({ colaborador_n2: usuarioAtual.nome, status: 'EM_ANDAMENTO' }).eq('id', id); window.carregarFilaN2(); recarregarTodosOsCards(); alert('Ticket assumido!'); } };

    const selectStatusModal = document.getElementById('modal-ticket-status');
    if(selectStatusModal) { selectStatusModal.addEventListener('change', (e) => { if(e.target.value === 'CONCLUIDO') { document.getElementById('box-comentario-normal').style.display = 'none'; document.getElementById('box-fechamento').style.display = 'block'; } else { document.getElementById('box-comentario-normal').style.display = 'block'; document.getElementById('box-fechamento').style.display = 'none'; } }); }

    window.abrirModalTicket = (id, ticketId, statusAtual) => {
        document.getElementById('modal-ticket-id').value = id; document.getElementById('modal-ticket-titulo').textContent = `Atualizar Status #${ticketId}`; document.getElementById('modal-ticket-status').value = statusAtual; document.getElementById('modal-ticket-comentario').value = ''; document.getElementById('modal-ticket-resolucao').value = ''; 
        if (statusAtual === 'CONCLUIDO') { document.getElementById('box-comentario-normal').style.display = 'none'; document.getElementById('box-fechamento').style.display = 'block'; } else { document.getElementById('box-comentario-normal').style.display = 'block'; document.getElementById('box-fechamento').style.display = 'none'; }
        document.getElementById('modal-ticket').classList.add('active'); 
    };
    document.getElementById('btn-fechar-modal')?.addEventListener('click', () => document.getElementById('modal-ticket').classList.remove('active'));
    document.getElementById('btn-salvar-modal')?.addEventListener('click', async () => {
        const id = document.getElementById('modal-ticket-id').value; const novoStatus = document.getElementById('modal-ticket-status').value; const novoComentario = document.getElementById('modal-ticket-comentario').value; const resolucaoFechamento = document.getElementById('modal-ticket-resolucao').value;
        if (novoStatus === 'CONCLUIDO' && resolucaoFechamento.trim() === '') { alert('Atenção: É obrigatório preencher a Descrição de Fecho do Ticket!'); return; }
        const btnSalvar = document.getElementById('btn-salvar-modal'); btnSalvar.textContent = 'A gravar...'; btnSalvar.disabled = true;
        try {
            const { data: dem } = await supabase.from('demandas').select('comentario').eq('id', id).single(); let historico = dem.comentario; const dataAgora = new Date().toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' });
            if (novoStatus === 'CONCLUIDO') { const linha = `\n[✅ TICKET CONCLUÍDO - ${usuarioAtual.nome}]:\nResolução: ${resolucaoFechamento}`; historico = (historico === 'Sem comentários ainda.') ? linha.trim() : historico + linha; } else if (novoComentario.trim() !== '') { const linha = `\n[${dataAgora} - Atualização por ${usuarioAtual.nome}]: ${novoComentario}`; historico = (historico === 'Sem comentários ainda.') ? linha.trim() : historico + linha; }
            await supabase.from('demandas').update({ status: novoStatus, comentario: historico }).eq('id', id); document.getElementById('modal-ticket').classList.remove('active'); window.carregarFilaN2(); recarregarTodosOsCards(); carregarDashboard();
        } catch(err) { alert('Erro ao atualizar ticket'); } finally { btnSalvar.textContent = 'Salvar'; btnSalvar.disabled = false; }
    });

    // ==========================================
    // 9. MOTOR SLA (CÁLCULO DINÂMICO DOS PRAZOS)
    // ==========================================
    function calcularSLADinamico() {
        const agora = new Date().getTime(); 
        document.querySelectorAll('.demanda-row').forEach(linha => {
            if(!linha.dataset.prazoLimite) return; const dataCriacao = new Date(linha.dataset.criadoEm).getTime(); const dataLimite = new Date(linha.dataset.prazoLimite).getTime(); const dot = linha.querySelector('.status-dot'); if(!dot) return; 
            dot.className = 'status-dot'; linha.classList.remove('row-gray');
            if (linha.dataset.status === 'CONCLUIDO') { dot.classList.add('dot-gray'); linha.classList.add('row-gray'); return; }
            const totalSLA = dataLimite - dataCriacao; const tempoPassado = agora - dataCriacao;
            if(totalSLA <= 0) { dot.classList.add('dot-gray'); return; }
            const perc = (tempoPassado / totalSLA) * 100;
            if (perc < 33) dot.classList.add('dot-green'); else if (perc < 66) dot.classList.add('dot-yellow'); else if (perc < 100) dot.classList.add('dot-red'); else { dot.classList.add('dot-gray'); linha.classList.add('row-gray'); }
        });
    }
    // Roda a atualização de cores de SLA a cada 1 minuto (60000ms)
    setInterval(calcularSLADinamico, 60000);

    // Recuperar a sessão caso o utilizador já tenha feito login
    const sessaoSalva = localStorage.getItem('gestaoN2_user');
    if (sessaoSalva) { usuarioAtual = JSON.parse(sessaoSalva); iniciarSistema(usuarioAtual); }

    // ==========================================
    // GERADOR DE PDF AVANÇADO (GRÁFICOS E TABELAS)
    // ==========================================
    document.getElementById('btn-exportar-pdf')?.addEventListener('click', async () => {
        const btn = document.getElementById('btn-exportar-pdf');
        btn.textContent = 'A gerar Relatório... (Aguarde)'; 
        btn.disabled = true;

        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');

            // 1. Obter Datas e Dados
            const inputInicio = document.getElementById('dash-data-inicio').value || new Date(Date.now() - 6 * 86400000).toISOString().split('T')[0];
            const inputFim = document.getElementById('dash-data-fim').value || new Date().toISOString().split('T')[0];
            const dataInicio = new Date(`${inputInicio}T00:00:00`).getTime();
            const dataFim = new Date(`${inputFim}T23:59:59`).getTime();

            const { data: demandas } = await supabase.from('demandas').select('*');
            const setoresPermitidos = typeof obterSetoresPermitidos === 'function' ? obterSetoresPermitidos() : 'TODOS';
            const demandasFiltradas = setoresPermitidos === 'TODOS' ? demandas : demandas.filter(dem => setoresPermitidos.includes(dem.setor));

            // Paleta de Cores baseada na imagem
            const CORES_SETORES = {
                'CRM': '#ff3b30', 'DIRETORIA': '#af52de', 'PORTABILIDADE': '#34c759',
                'RELACIONAMENTO': '#004d40', 'RETENCAO': '#ff6b22', 'COMERCIAL': '#5856d6'
            };

            // 2. Processar Estatísticas
            let setorStats = {};
            let n2Stats = {};
            let n2Nomes = new Set();

            Object.keys(CORES_SETORES).forEach(s => setorStats[s] = { concluidos: 0, impedidos: 0, em_andamento: 0, total: 0 });

            demandasFiltradas.forEach(d => {
                const dataDemanda = new Date(d.criado_em).getTime();
                if (dataDemanda >= dataInicio && dataDemanda <= dataFim) {
                    
                    if (!setorStats[d.setor]) setorStats[d.setor] = { concluidos: 0, impedidos: 0, em_andamento: 0, total: 0 };
                    setorStats[d.setor].total++;
                    
                    if (d.status === 'CONCLUIDO') setorStats[d.setor].concluidos++;
                    else if (d.status === 'IMPEDIDO') setorStats[d.setor].impedidos++;
                    else setorStats[d.setor].em_andamento++;

                    if (d.colaborador_n2 && d.colaborador_n2 !== 'Aguardando captura') {
                        n2Nomes.add(d.colaborador_n2);
                        if (!n2Stats[d.colaborador_n2]) n2Stats[d.colaborador_n2] = { count: 0, totalTimeMs: 0, setores: {} };
                        if (!n2Stats[d.colaborador_n2].setores[d.setor]) n2Stats[d.colaborador_n2].setores[d.setor] = 0;
                        
                        if (d.status === 'CONCLUIDO') {
                            n2Stats[d.colaborador_n2].count++;
                            n2Stats[d.colaborador_n2].setores[d.setor]++;
                            let tempoGasto = d.prazo_limite ? new Date(d.prazo_limite).getTime() - new Date(d.criado_em).getTime() : 0;
                            n2Stats[d.colaborador_n2].totalTimeMs += Math.abs(tempoGasto);
                        }
                    }
                }
            });

            // 3. Função Auxiliar para gerar Gráficos em Base64
            const renderChartToBase64 = (config, width, height) => {
                return new Promise((resolve) => {
                    const canvas = document.createElement('canvas');
                    canvas.width = width; canvas.height = height;
                    document.body.appendChild(canvas);
                    canvas.style.display = 'none';
                    config.options.animation = false; // Desativa animação para captura instantânea
                    config.options.responsive = false;
                    const chart = new Chart(canvas, config);
                    setTimeout(() => {
                        resolve(canvas.toDataURL('image/png'));
                        chart.destroy();
                        canvas.remove();
                    }, 50);
                });
            };

            // ---- MONTAGEM DO PDF ----
            
            // Cabeçalho
            doc.setFont("helvetica", "bold"); doc.setFontSize(22); doc.setTextColor(30, 30, 30);
            doc.text("Relatório de produtividade N2", 105, 20, { align: 'center' });
            doc.setFontSize(11); doc.setFont("helvetica", "normal"); doc.setTextColor(100, 100, 100);
            doc.text(`${inputInicio.split('-').reverse().join('/')} a ${inputFim.split('-').reverse().join('/')}`, 105, 28, { align: 'center' });

            // Título Secção 1
            doc.setFillColor(59, 130, 246); doc.roundedRect(65, 35, 80, 10, 5, 5, 'F');
            doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(255, 255, 255);
            doc.text("Performance Setores", 105, 42, { align: 'center' });
            doc.setTextColor(50, 50, 50); doc.setFontSize(11); doc.setFont("helvetica", "normal");
            doc.text("Desempenho de demandas concluídas no período", 105, 52, { align: 'center' });

            // Gerar e Inserir Gráficos Gauge (Meia-lua)
            const xPositions = [20, 85, 150];
            const yPositions = [60, 95];
            let gaugeIndex = 0;

            for (const [setor, stats] of Object.entries(setorStats)) {
                if (gaugeIndex >= 6) break; // Limita a 6 para layout
                let percentual = stats.total > 0 ? Math.round((stats.concluidos / stats.total) * 100) : 0;
                let cor = CORES_SETORES[setor] || '#3b82f6';
                
                let gaugeConfig = {
                    type: 'doughnut',
                    data: {
                        datasets: [{ data: [percentual, 100 - percentual], backgroundColor: [cor, '#e2e8f0'], borderWidth: 0 }]
                    },
                    options: {
                        rotation: -90, circumference: 180, cutout: '75%',
                        plugins: { tooltip: { enabled: false }, legend: { display: false } }
                    }
                };

                let imgData = await renderChartToBase64(gaugeConfig, 300, 200);
                let col = gaugeIndex % 3;
                let row = Math.floor(gaugeIndex / 3);
                
                doc.addImage(imgData, 'PNG', xPositions[col], yPositions[row], 40, 25);
                
                // Texto do Gauge (Percentagem e Nome)
                doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(0, 0, 0);
                doc.text(`${percentual}%`, xPositions[col] + 20, yPositions[row] + 22, { align: 'center' });
                doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(80, 80, 80);
                doc.text(setor, xPositions[col] + 20, yPositions[row] + 30, { align: 'center' });
                
                gaugeIndex++;
            }

            // Título Secção 2
            doc.setFillColor(59, 130, 246); doc.roundedRect(15, 140, 180, 10, 5, 5, 'F');
            doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(255, 255, 255);
            doc.text("DEMANDAS CONCLUÍDAS - CADA N2", 105, 147, { align: 'center' });

            // Gerar e Inserir Gráfico de Barras Agrupadas
            let analistasArray = Array.from(n2Nomes);
            let datasetsBarras = Object.keys(CORES_SETORES).map(setor => {
                return {
                    label: setor,
                    backgroundColor: CORES_SETORES[setor],
                    data: analistasArray.map(nome => (n2Stats[nome].setores[setor] || 0))
                };
            });

            let barConfig = {
                type: 'bar',
                data: { labels: analistasArray, datasets: datasetsBarras },
                options: {
                    scales: { x: { grid: { display: false } }, y: { beginAtZero: true } },
                    plugins: { legend: { position: 'top', labels: { boxWidth: 12 } } }
                }
            };

            if (analistasArray.length > 0) {
                let barImgData = await renderChartToBase64(barConfig, 800, 350);
                doc.addImage(barImgData, 'PNG', 15, 155, 180, 75);
            } else {
                doc.setTextColor(100, 100, 100); doc.setFontSize(12);
                doc.text("Sem dados de conclusão para N2 neste período.", 105, 180, { align: 'center' });
            }

            // Adicionar Nova Página para as Tabelas
            doc.addPage();
            
            // Tabela 1: Ranking N2
            const n2Ranking = analistasArray.map(nome => {
                let mediaSlaMs = n2Stats[nome].count > 0 ? n2Stats[nome].totalTimeMs / n2Stats[nome].count : 0;
                let horas = Math.floor(mediaSlaMs / (1000 * 60 * 60));
                let minutos = Math.floor((mediaSlaMs % (1000 * 60 * 60)) / (1000 * 60));
                let tmdFormatado = isNaN(horas) || horas < 0 ? "N/A" : `${horas}h ${minutos}m`;
                return [nome, n2Stats[nome].count, tmdFormatado];
            }).sort((a, b) => b[1] - a[1]);

            doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(30, 30, 30);
            doc.text("Ranking N2 (Tickets concluídos)", 14, 20);
            
            doc.autoTable({
                startY: 25,
                head: [['POSIÇÃO', 'ANALISTA', 'CONCLUÍDOS', 'TEMPO MÉDIO']],
                body: n2Ranking.map((item, index) => [`${index + 1}º`, item[0], item[1], item[2]]),
                theme: 'grid', headStyles: { fillColor: [59, 130, 246] }, styles: { halign: 'center' }
            });

            // Tabela 2: Relatório por Setor
            let finalY = doc.lastAutoTable.finalY + 15;
            doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(30, 30, 30);
            doc.text("Relatório por Setor", 14, finalY);

            doc.autoTable({
                startY: finalY + 5,
                head: [['SETOR', 'CONCLUÍDAS', 'IMPEDIDAS', 'EM ANDAMENTO']],
                body: Object.keys(setorStats).map(setor => [
                    setor, 
                    setorStats[setor].concluidos, 
                    setorStats[setor].impedidos, 
                    setorStats[setor].em_andamento
                ]),
                theme: 'grid', headStyles: { fillColor: [15, 23, 42] }, styles: { halign: 'center' }
            });

            // Salvar o ficheiro
            doc.save(`Relatorio_N2_${inputInicio}_a_${inputFim}.pdf`);
            
        } catch (error) {
            console.error("Erro na geração do PDF:", error);
            alert("Erro ao gerar PDF. Verifique a consola.");
        } finally {
            btn.textContent = '⬇ Baixar PDF';
            btn.disabled = false;
        }
  // ==========================================
    // ATUALIZAÇÃO AUTOMÁTICA INTELIGENTE (3s)
    // ==========================================
    setInterval(async () => {
        try {
            // 1. Busca no Supabase APENAS os comentários dos tickets que estão abertos (poupa internet e memória)
            const { data: demandasAtivas, error } = await supabase
                .from('demandas')
                .select('id, comentario')
                .neq('status', 'CONCLUIDO');

            if (error) throw error;

            if (demandasAtivas) {
                // 2. Percorre cada ticket aberto
                demandasAtivas.forEach(dem => {
                    // Procura o local do texto do chat no HTML usando o ID que criámos
                    const historicoEl = document.getElementById(`chat-historico-${dem.id}`);
                    
                    // Se o ticket estiver visível na tela e o texto for diferente, atualiza silenciosamente!
                    if (historicoEl) {
                        const novoTexto = dem.comentario || 'Sem comentários ainda.';
                        // Atualiza apenas se houve mudança real (evita o ecrã piscar)
                        if (historicoEl.innerText !== novoTexto && historicoEl.innerHTML !== novoTexto) {
                            // Preserva quebras de linha substituindo \n por <br> se o elemento for HTML
                            historicoEl.innerHTML = novoTexto.replace(/\n/g, '<br>');
                        }
                    }
                });
            }
            
            // 3. Opcional: Atualiza os números gerais do dashboard silenciosamente
            if (typeof atualizarDashboard === 'function') {
                atualizarDashboard();
            }

        } catch (err) {
            console.error("Erro na atualização automática:", err);
        }
    }, 3000);
    });
    });