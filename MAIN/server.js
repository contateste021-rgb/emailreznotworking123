const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const cors = require('cors');

const app = express();
const PORT = 80;

app.use(express.json({ limit: '10mb' }));
app.use(cors());

// --- 1. BANCO DE DADOS ---
const db = new sqlite3.Database('./users.db', (err) => {
    if (err) console.error(err.message);
    console.log('>> REZMAIL Database Loaded.');
});

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE,
        password TEXT,
        is_blocked INTEGER DEFAULT 0,
        security_word TEXT DEFAULT NULL,
        first_name TEXT,
        last_name TEXT,
        country TEXT,
        birth_date TEXT,
        is_admin_created INTEGER DEFAULT 0
    )`);
    
    // Atualiza colunas se não existirem
    const addCols = [
        "ALTER TABLE users ADD COLUMN first_name TEXT",
        "ALTER TABLE users ADD COLUMN last_name TEXT",
        "ALTER TABLE users ADD COLUMN country TEXT",
        "ALTER TABLE users ADD COLUMN birth_date TEXT",
        "ALTER TABLE users ADD COLUMN is_admin_created INTEGER DEFAULT 0" 
    ];
    addCols.forEach(cmd => db.run(cmd, () => {}));

    // Criação automática OU ATUALIZAÇÃO do usuário Epic Games
    db.run(`INSERT OR IGNORE INTO users (email, password, first_name, last_name, country, is_blocked, is_admin_created) 
            VALUES ('help@accts.epicgames.com', '$2b$10$X7X7X7X7X7X7X7X7X7X7XuX7X7X7X7X7X7X7X7X7X7X7X7X7X7X7', 'Epic', 'Games', 'USA', 0, 1)`);
    
    // Força o usuário Epic a ser marcado como admin_created
    db.run("UPDATE users SET is_admin_created = 1 WHERE email = 'help@accts.epicgames.com'");

    db.run(`CREATE TABLE IF NOT EXISTS emails (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sender TEXT,
        recipient TEXT,
        subject TEXT,
        body TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_read INTEGER DEFAULT 0,
        is_archived INTEGER DEFAULT 0,
        is_deleted INTEGER DEFAULT 0
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS system_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        action TEXT,
        details TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
});

function logAction(action, details) {
    db.run("INSERT INTO system_logs (action, details) VALUES (?, ?)", [action, details]);
}

// --- 2. FRONTEND ---
const FRONTEND_CODE = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>REZMAIL - Futuro Conectado</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <style>
        :root {
            --glass-base: rgba(20, 40, 30, 0.75);
            --glass-highlight: rgba(255, 255, 255, 0.1);
            --glass-border: rgba(255, 255, 255, 0.15);
            --glass-blur: blur(25px);
            --rez-green-primary: #00d97e;
            --rez-green-secondary: #00b368;
            --rez-green-glow: rgba(0, 217, 126, 0.4);
            --text-primary: #ffffff;
            --text-secondary: #a0b0a8;
            --radius-xl: 28px;
            --radius-lg: 18px;
            --radius-md: 12px;
            --shadow-soft: 0 10px 30px rgba(0,0,0,0.3);
            --input-bg: rgba(0,0,0,0.2);
        }

        body.light-mode {
            background: linear-gradient(135deg, #e8f5e9, #ffffff);
            --glass-base: rgba(255, 255, 255, 0.65);
            --glass-border: rgba(0, 0, 0, 0.1);
            --text-primary: #1a1a1a;
            --text-secondary: #555555;
            --input-bg: rgba(255,255,255,0.6);
            animation: none;
        }

        body {
            margin: 0;
            font-family: 'Inter', sans-serif;
            color: var(--text-primary);
            height: 100vh;
            overflow: hidden;
            background: linear-gradient(-45deg, #051a10, #00331f, #002616, #000000);
            background-size: 400% 400%;
            animation: gradientBG 15s ease infinite;
            transition: background 0.5s ease;
        }

        @keyframes gradientBG {
            0% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
        }

        .hidden { display: none !important; }

        .header-top { display: flex; align-items: center; justify-content: center; margin-bottom: 30px; gap: 15px; }
        .rez-logo {
            font-weight: 800; font-size: 28px; letter-spacing: -1px; display: flex; align-items: center;
            background: linear-gradient(135deg, #fff, var(--rez-green-primary));
            -webkit-background-clip: text; -webkit-text-fill-color: transparent;
            text-shadow: 0 4px 15px var(--rez-green-glow);
        }
        .light-mode .rez-logo {
             background: linear-gradient(135deg, #004d2e, var(--rez-green-primary));
            -webkit-background-clip: text;
        }
        .rez-logo span { 
            background: var(--rez-green-primary); -webkit-background-clip: text; -webkit-text-fill-color: transparent;
            margin-right: 8px; font-size: 1.2em; 
        }
        .theme-toggle {
            cursor: pointer; font-size: 20px; background: var(--glass-highlight); 
            width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
            transition: 0.3s; box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .theme-toggle:hover { background: var(--rez-green-primary); color: #fff; transform: rotate(15deg); }

        .glass-panel {
            background: var(--glass-base); backdrop-filter: var(--glass-blur); -webkit-backdrop-filter: var(--glass-blur);
            border: 1px solid var(--glass-border); box-shadow: var(--shadow-soft);
        }

        .btn {
            padding: 12px 20px; border: none; border-radius: var(--radius-lg); cursor: pointer;
            font-size: 14px; font-weight: 600; color: #fff; transition: all 0.3s;
            display: inline-flex; align-items: center; justify-content: center;
        }
        .btn:hover { transform: translateY(-2px); box-shadow: 0 6px 15px rgba(0,0,0,0.3); }
        .btn-primary { background: linear-gradient(135deg, var(--rez-green-primary), var(--rez-green-secondary)); color: #0a2a1a; }
        .btn-danger { background: linear-gradient(135deg, #ff5f5f, #d32f2f); }
        .btn-warning { background: linear-gradient(135deg, #ffd54f, #fbc02d); color: #3e2723; }
        .btn-success { background: linear-gradient(135deg, #4db6ac, #00897b); }
        .btn-secondary { background: rgba(128,128,128,0.2); color: var(--text-primary); border: 1px solid var(--glass-border); }

        input, textarea, select {
            background: var(--input-bg); border: 1px solid var(--glass-border); color: var(--text-primary);
            padding: 14px 16px; width: 100%; box-sizing: border-box; margin-bottom: 12px;
            border-radius: var(--radius-md); font-family: inherit; transition: 0.3s; outline: none;
        }
        input:focus, textarea:focus { border-color: var(--rez-green-primary); box-shadow: 0 0 0 2px var(--rez-green-glow); }
        
        select option { background: #002616; color: #fff; }

        .avatar-circle {
            width: 38px; height: 38px; min-width: 38px; border-radius: 50%;
            background: linear-gradient(135deg, #00897b, #00d97e);
            color: #fff; display: flex; align-items: center; justify-content: center;
            font-weight: 700; font-size: 16px; margin-right: 12px;
            box-shadow: 0 2px 10px rgba(0,217,126,0.2);
            text-transform: uppercase;
        }

        #login-screen { display: flex; justify-content: center; align-items: center; height: 100%; flex-direction: column; }
        .login-card {
            background: var(--glass-base); backdrop-filter: blur(40px); padding: 40px;
            border-radius: var(--radius-xl); width: 400px; text-align: center;
            border: 1px solid var(--glass-border); box-shadow: var(--shadow-soft);
            max-height: 85vh; overflow-y: auto;
        }

        .app-container { display: flex; height: 100vh; padding: 15px; box-sizing: border-box; gap: 15px; }
        .sidebar { width: 240px; border-radius: var(--radius-xl); display: flex; flex-direction: column; padding: 25px; flex-shrink: 0; }
        .menu-item {
            padding: 12px 16px; cursor: pointer; border-radius: var(--radius-md); color: var(--text-secondary);
            margin-bottom: 8px; display: flex; align-items: center; font-weight: 500; transition: 0.3s;
        }
        .menu-item:hover { background: rgba(255,255,255,0.1); color: var(--text-primary); }
        .menu-item.active { background: var(--rez-green-glow); color: var(--rez-green-primary); font-weight: 700; }
        
        .content-area { flex: 1; border-radius: var(--radius-xl); display: flex; overflow: hidden; }
        .email-list-panel { width: 400px; background: rgba(255,255,255,0.02); border-right: 1px solid var(--glass-border); display: flex; flex-direction: column; }
        
        .email-item { padding: 20px; border-bottom: 1px solid var(--glass-border); cursor: pointer; transition: 0.2s; display: flex; align-items: flex-start; }
        .email-item:hover { background: rgba(255,255,255,0.05); }
        .email-item.unread .subject { color: var(--rez-green-primary); font-weight: 700; }
        .email-info { flex: 1; overflow: hidden; }
        .subject { font-weight: 600; font-size: 15px; margin-bottom: 4px; display:block; }
        .snippet { font-size: 13px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display:block;}

        .reading-panel { flex: 1; display: flex; flex-direction: column; background: rgba(255,255,255,0.03); }
        .email-toolbar { padding: 15px; border-bottom: 1px solid var(--glass-border); display: flex; gap: 10px; }
        .email-body-container { padding: 40px; overflow-y: auto; flex:1; line-height: 1.6; }
        .sender-header { display: flex; align-items: center; margin-bottom: 20px; border-bottom: 1px solid var(--glass-border); padding-bottom: 15px; }

        .modal-overlay {
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background: rgba(0,0,0,0.7); backdrop-filter: blur(10px); z-index: 2000;
            display: flex; justify-content: center; align-items: center;
        }
        .modal-glass-box {
            background: var(--glass-base); padding: 30px; border-radius: var(--radius-xl); width: 450px;
            border: 1px solid var(--rez-green-primary); box-shadow: 0 20px 50px rgba(0,0,0,0.5);
            max-height: 90vh; overflow-y: auto;
        }

        .loader-spinner {
            border: 4px solid rgba(255,255,255,0.1); border-top: 4px solid var(--rez-green-primary);
            border-radius: 50%; width: 40px; height: 40px; animation: spin 1s linear infinite; margin: 0 auto;
        }
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }

        .suggestion-chip {
            background: var(--rez-green-glow); color: var(--rez-green-primary); padding: 5px 10px;
            border-radius: 15px; font-size: 12px; cursor: pointer; margin: 2px; display: inline-block;
        }
        .admin-log-item { font-size: 12px; padding: 10px; border-bottom: 1px solid var(--glass-border); color: var(--text-secondary); }
        .admin-log-item strong { color: var(--rez-green-primary); }

        .choice-btn { width: 100%; margin-bottom: 10px; padding: 20px; font-size: 18px; }

        .user-card { 
            padding: 10px; border: 1px solid var(--glass-border); margin-bottom: 8px; 
            border-radius: 8px; background: rgba(0,0,0,0.1); 
            display: flex; align-items: center;
        }
        .user-card-actions { margin-left: auto; display: flex; gap: 5px; }
        .search-box {
            padding: 10px 15px; margin: 10px; border-radius: 20px;
            background: rgba(0,0,0,0.3); border: 1px solid var(--glass-border);
            color: var(--text-primary); width: calc(100% - 20px);
        }

    </style>
</head>
<body class="">

    <div id="loading-overlay" class="modal-overlay hidden" style="z-index: 9999; flex-direction: column;">
        <div class="rez-logo" style="font-size: 32px; margin-bottom: 20px;"><span>⚡</span> REZ</div>
        <div class="loader-spinner"></div>
    </div>

    <div id="login-screen">
        <div class="login-card">
            <div class="header-top">
                <div class="rez-logo"><span>⚡</span> REZ MAIL</div>
                <div class="theme-toggle" onclick="toggleTheme()" title="Mudar Tema">🌗</div>
            </div>
            
            <div id="msg" style="color:#ff5f5f; margin-bottom:15px; font-size:13px; font-weight:600; min-height:18px;"></div>

            <div id="form-login">
                <input type="text" id="login-email" placeholder="E-mail (ex: seu@rezmail.lat)">
                <input type="password" id="login-pass" placeholder="Senha">
                <button class="btn btn-primary" style="width:100%; margin-top: 10px;" onclick="doLogin()">ENTRAR</button>
                <div class="forgot-pass" style="margin-top:15px; font-size:12px; text-decoration:underline; cursor:pointer;" onclick="openRecover()">Esqueci minha senha</div>
                <p style="margin-top: 20px; font-size:13px; cursor:pointer; color:var(--rez-green-primary);" onclick="switchForm('register')">Não tem conta? <b>Criar agora</b></p>
            </div>

            <div id="form-register" class="hidden" style="text-align: left;">
                <h3 style="margin: 0 0 15px 0; font-size: 16px; color: var(--rez-green-primary);">Criar Nova Conta</h3>
                
                <input type="text" id="reg-name" placeholder="Nome" oninput="genSuggestions()">
                <input type="text" id="reg-surname" placeholder="Sobrenome" oninput="genSuggestions()">
                <input type="date" id="reg-dob" placeholder="Data Nasc.">
                
                <label style="font-size:11px; color:var(--text-secondary);">Escolha seu usuário:</label>
                <input type="text" id="reg-username" placeholder="usuario@rezmail.lat" style="margin-bottom: 5px;">
                <div id="suggestions-box" style="margin-bottom: 15px;"></div>

                <input type="password" id="reg-pass" placeholder="Senha (Min. 8 caracteres)">
                <input type="text" id="reg-country" placeholder="País">

                <div style="margin-top:10px; padding:10px; background:rgba(255,255,255,0.05); border-radius:10px;">
                    <label id="captcha-label" style="font-size:13px; color:var(--rez-green-primary); display:block; margin-bottom:5px;">Verificação: Quanto é ? + ?</label>
                    <input type="number" id="captcha-input" placeholder="Resposta" style="margin-bottom:0;">
                </div>

                <button class="btn btn-primary" style="width:100%; margin-top: 10px;" onclick="doRegister()">CRIAR CONTA</button>
                <p style="text-align:center; margin-top: 15px; font-size:13px; cursor:pointer;" onclick="switchForm('login')">Voltar para Login</p>
            </div>
        </div>
    </div>

    <div id="admin-choice-screen" class="hidden" style="display: flex; justify-content: center; align-items: center; height: 100vh;">
        <div class="glass-panel" style="padding: 50px; text-align: center; border-radius: 28px; width: 400px;">
            <div class="header-top">
                <div class="rez-logo"><span>⚡</span> REZ ADMIN</div>
                <div class="theme-toggle" onclick="toggleTheme()">🌗</div>
            </div>
            <h3 style="margin-bottom: 30px; font-weight:400;">Bem-vindo, Administrador.</h3>
            <button class="btn btn-primary choice-btn" onclick="chooseAdminPath('panel')">🛠️ Painel Admin</button>
            <button class="btn btn-success choice-btn" onclick="chooseAdminPath('email')">📨 Meu E-mail</button>
            <div style="margin-top: 20px;">
                <button class="btn btn-danger" onclick="logout()">Sair</button>
            </div>
        </div>
    </div>

    <div id="admin-screen" class="app-container hidden">
        <div class="sidebar glass-panel" style="width: 280px;">
            <div class="header-top"><div class="rez-logo"><span>⚡</span> REZ ADMIN</div></div>
            <div class="menu-item active" onclick="showAdminTab('users')"><span>👥</span> Usuários</div>
            <div class="menu-item" onclick="showAdminTab('logs')"><span>📜</span> Logs do Sistema</div>
            <div style="flex:1"></div>
            <button class="btn btn-danger" style="width:100%" onclick="logout()">SAIR</button>
        </div>
        <div class="content-area glass-panel" style="flex-direction: column;">
            
            <div id="admin-tab-users" style="display:flex; height:100%;">
                <div class="admin-users-panel" style="width:380px; overflow-y:auto; padding:10px; border-right: 1px solid var(--glass-border);">
                    <h3 style="margin:10px;">Gerenciar Usuários</h3>
                    
                    <button class="btn btn-success" style="width:95%; margin: 5px 10px;" onclick="openAdminCreateModal()">➕ Novo Usuário (Custom)</button>
                    
                    <input type="text" id="search-users" class="search-box" placeholder="🔎 Pesquisar usuário..." onkeyup="filterUsers()">
                    <div id="users-container"></div>
                </div>
                <div class="admin-composer-panel" style="flex:1; padding:30px;">
                     <div class="composer-glass-box">
                        <h3 style="color:var(--rez-green-primary); margin-top:0;">Comunicado</h3>
                        
                        <input type="text" id="adm-send-to" placeholder="Destinatário (vazio para todos os usuários)" 
                               style="background: var(--input-bg); color: var(--text-primary); border: 1px solid var(--glass-border);">
                        
                        <label style="font-size: 12px; color: var(--text-secondary);">Remetente (Identidade):</label>
                        <select id="adm-sender-identity" style="margin-bottom: 10px;">
                            <option value="sistema@rezmail.lat">Sistema (Padrão)</option>
                            </select>

                        <input type="text" id="adm-sub" placeholder="Assunto" 
                               style="background: var(--input-bg); color: var(--text-primary); border: 1px solid var(--glass-border);">
                        
                        <textarea id="adm-body" style="flex:1; background: var(--input-bg); color: var(--text-primary); border: 1px solid var(--glass-border);" 
                                  placeholder="Mensagem..."></textarea>
                        
                        <button class="btn btn-primary" onclick="sendAdminEmail()">Enviar</button>
                     </div>
                </div>
            </div>

            <div id="admin-tab-logs" class="hidden" style="padding: 20px; overflow-y: auto; height: 100%;">
                <h2>Histórico de Atividades</h2>
                <div id="logs-container">Carregando logs...</div>
            </div>
        </div>
    </div>

    <div id="user-screen" class="app-container hidden">
        <div class="sidebar glass-panel">
            <div class="header-top"><div class="rez-logo"><span>⚡</span> REZ MAIL</div></div>
            
            <button class="btn btn-primary" style="width:100%; margin-bottom: 20px;" onclick="openCompose()"><span>✏️</span> Escrever</button>

            <div class="menu-item active" id="menu-inbox" onclick="loadFolder('inbox')"><span>📨</span> Entrada</div>
            <div class="menu-item" id="menu-sent" onclick="loadFolder('sent')"><span>📤</span> Enviados</div>
            <div class="menu-item" id="menu-archive" onclick="loadFolder('archive')"><span>📂</span> Arquivados</div>
            <div class="menu-item" id="menu-trash" onclick="loadFolder('trash')"><span>🗑️</span> Lixeira</div>
            <div style="flex:1"></div>
            
            <div class="user-footer">
                <div style="display:flex; align-items: center; width:100%; gap: 10px;">
                    <div id="my-avatar"></div>
                    <div style="flex:1; overflow:hidden;">
                         <small id="user-display" style="font-weight:bold; color:var(--rez-green-primary); display:block; white-space:nowrap; text-overflow:ellipsis; overflow:hidden;">User</small>
                         <div style="display:flex; gap: 5px; margin-top: 2px;">
                             <span class="settings-btn" onclick="openSettings()" title="Configurações" style="cursor:pointer; font-size:12px;">⚙️</span>
                             <div class="theme-toggle" onclick="toggleTheme()" style="width:18px; height:18px; font-size:10px;">🌗</div>
                         </div>
                    </div>
                </div>
            </div>
            <button class="btn btn-danger" style="width:100%; margin-top:10px;" onclick="logout()">SAIR</button>
        </div>

        <div class="content-area glass-panel">
            <div class="email-list-panel">
                <div class="list-header" style="padding:15px; border-bottom:1px solid var(--glass-border);">
                    <h2 id="folder-title" style="margin:0 0 10px 0;">Caixa de Entrada</h2>
                    <input type="text" id="search-emails" class="search-box" placeholder="🔎 Pesquisar email..." style="margin:0; width:100%;" onkeyup="filterEmails()">
                </div>
                <div id="inbox-container" style="flex:1; overflow-y: auto;"></div>
            </div>
            <div id="reading-pane" class="reading-panel">
                <div class="empty-state" style="height:100%; display:flex; justify-content:center; align-items:center; flex-direction:column; opacity:0.5;">
                    <span style="font-size:50px;">⚡</span>Selecione uma mensagem
                </div>
            </div>
        </div>
    </div>

    <div id="admin-create-modal" class="modal-overlay hidden">
        <div class="modal-glass-box">
            <h2 class="modal-title" style="color: var(--rez-green-primary);">Criar Usuário Personalizado</h2>
            <p style="font-size:12px; color:var(--text-secondary);">Sem restrições de domínio. Use com cuidado.</p>
            
            <input type="text" id="adm-create-email" placeholder="E-mail Completo (ex: suporte@google.com)">
            <input type="password" id="adm-create-pass" placeholder="Senha">
            <input type="text" id="adm-create-name" placeholder="Nome">
            <input type="text" id="adm-create-country" placeholder="País (Opcional)">

            <button class="btn btn-success" style="width:100%; margin-top:10px;" onclick="submitAdminCreateUser()">Criar Usuário</button>
            <button class="btn btn-secondary" style="width:100%; margin-top:10px;" onclick="closeModal('admin-create-modal')">Cancelar</button>
        </div>
    </div>

    <div id="compose-modal" class="modal-overlay hidden">
        <div class="modal-glass-box" style="width: 600px;">
            <h2 class="modal-title">Nova Mensagem</h2>
            <input type="text" id="comp-to" placeholder="Para: usuario@rezmail.lat">
            <input type="text" id="comp-sub" placeholder="Assunto">
            <textarea id="comp-body" placeholder="Escreva aqui..." style="min-height: 200px;"></textarea>
            <div class="modal-actions">
                <button class="btn btn-secondary" onclick="closeModal('compose-modal')">Cancelar</button>
                <button class="btn btn-primary" onclick="sendUserEmail()">Enviar 🚀</button>
            </div>
        </div>
    </div>

    <div id="settings-modal" class="modal-overlay hidden">
        <div class="modal-glass-box">
            <h2 class="modal-title">Configurações da Conta</h2>
            
            <div style="display:flex; gap:10px; margin-bottom:20px; border-bottom:1px solid var(--glass-border); padding-bottom:10px;">
                <button class="btn btn-secondary" style="flex:1; padding:5px;" onclick="showSettingsTab('profile')">Perfil</button>
                <button class="btn btn-secondary" style="flex:1; padding:5px;" onclick="showSettingsTab('security')">Segurança</button>
                <button class="btn btn-danger" style="flex:1; padding:5px; font-size:12px;" onclick="showSettingsTab('danger')">Excluir E-Mail</button>
            </div>

            <div id="set-tab-profile">
                <div class="section-label" style="color:var(--text-secondary); font-size:12px; margin-bottom:5px;">Seu Endereço de Email</div>
                <div style="display:flex; gap:8px; margin-bottom:15px;">
                    <input type="text" id="profile-email" readonly style="opacity:0.6; cursor:not-allowed; margin-bottom:0;">
                    <button class="btn btn-secondary" onclick="copyEmail()" style="width:auto; padding:10px;">📋 Copiar</button>
                </div>

                <div class="section-label">Editar Dados Pessoais</div>
                <input type="text" id="edit-name" placeholder="Nome">
                <input type="text" id="edit-surname" placeholder="Sobrenome">
                <input type="text" id="edit-country" placeholder="País">
                <button class="btn btn-success" style="width:100%" onclick="saveProfile()">Salvar Perfil</button>
            </div>

            <div id="set-tab-security" class="hidden">
                <div class="section-label">Alterar Senha</div>
                <input type="password" id="curr-pass" placeholder="Senha Atual">
                <input type="password" id="new-pass" placeholder="Nova Senha (Min 8 chars)">
                <input type="password" id="conf-pass" placeholder="Confirmar Nova Senha">
                
                <div class="section-label">Palavra de Segurança</div>
                <input type="text" id="sec-word" placeholder="Palavra para recuperação">
                
                <button class="btn btn-primary" style="width:100%" onclick="saveSecurity()">Atualizar Segurança</button>
            </div>

            <div id="set-tab-danger" class="hidden">
                <div style="border: 1px solid #d32f2f; background: rgba(211, 47, 47, 0.1); padding: 15px; border-radius: 10px; text-align: center;">
                    <h3 style="color:#ff5f5f; margin-top:0;">EXCLUIR CONTA</h3>
                    <p style="font-size:13px; color:var(--text-secondary);">Esta ação é irreversível. Todos os seus e-mails e dados serão apagados permanentemente.</p>
                    
                    <p style="font-size:12px; margin-bottom:5px;">Para confirmar, digite <strong>DELETE-MAIL</strong> abaixo:</p>
                    <input type="text" id="delete-confirm-input" placeholder="DELETE-MAIL" style="text-align:center; border-color: #ff5f5f;">
                    
                    <button class="btn btn-danger" style="width:100%" onclick="requestDeleteAccount()">💥 Excluir Minha Conta</button>
                </div>
            </div>

            <div style="margin-top:20px; text-align:right;">
                <button class="btn btn-secondary" onclick="closeModal('settings-modal')">Fechar</button>
            </div>
        </div>
    </div>

    <div id="recover-modal" class="modal-overlay hidden">
        <div class="modal-glass-box">
            <h2 class="modal-title">Recuperar Acesso</h2>
            <div id="rec-step-1">
                <input type="text" id="rec-email" placeholder="E-mail da conta">
                <button class="btn btn-primary" style="width:100%" onclick="checkRecovery()">Buscar</button>
            </div>
            <div id="rec-step-2" class="hidden">
                <p>Digite sua palavra de segurança:</p>
                <input type="text" id="rec-word-try">
                <input type="password" id="rec-new-pass-final" placeholder="Nova Senha">
                <button class="btn btn-success" style="width:100%" onclick="doRecovery()">Redefinir</button>
            </div>
            <div id="rec-step-fail" class="hidden" style="text-align:center;">
                <p style="color:#ff5f5f">Sem método configurado.</p>
                <p>Contate: admin@rezmail.lat</p>
            </div>
            <button class="btn btn-secondary" style="margin-top:15px;" onclick="closeModal('recover-modal')">Fechar</button>
        </div>
    </div>

    <script>
        const api = window.location.origin;
        let currentUser = '';
        let currentFolder = 'inbox';
        let currentOpenEmailId = null;
        const adminEmail = 'admin@rezmail.lat';
        
        // Variavel para captcha
        let captchaResult = 0;

        function toggleTheme() {
            document.body.classList.toggle('light-mode');
            const isLight = document.body.classList.contains('light-mode');
            localStorage.setItem('rezTheme', isLight ? 'light' : 'dark');
        }
        if(localStorage.getItem('rezTheme') === 'light') document.body.classList.add('light-mode');

        function showLoader() { document.getElementById('loading-overlay').classList.remove('hidden'); }
        function hideLoader() { document.getElementById('loading-overlay').classList.add('hidden'); }
        function closeModal(id) { document.getElementById(id).classList.add('hidden'); }
        
        function switchForm(form) {
            document.getElementById('form-login').classList.add('hidden');
            document.getElementById('form-register').classList.add('hidden');
            document.getElementById('form-' + form).classList.remove('hidden');
            document.getElementById('msg').innerText = '';
            
            if(form === 'register') initCaptcha();
        }

        function initCaptcha() {
            const a = Math.floor(Math.random() * 9) + 1;
            const b = Math.floor(Math.random() * 9) + 1;
            captchaResult = a + b;
            document.getElementById('captcha-label').innerText = \`Verificação: Quanto é \${a} + \${b}?\`;
            document.getElementById('captcha-input').value = '';
        }
        
        function clearReadingPane() {
            document.getElementById('reading-pane').innerHTML = \`
                <div class="empty-state" style="height:100%; display:flex; justify-content:center; align-items:center; flex-direction:column; opacity:0.5;">
                    <span style="font-size:50px;">⚡</span>Selecione uma mensagem
                </div>\`;
            currentOpenEmailId = null;
        }

        function getAvatar(nameOrEmail) {
            const letter = nameOrEmail ? nameOrEmail.charAt(0).toUpperCase() : '?';
            return \`<div class="avatar-circle">\${letter}</div>\`;
        }

        async function doLogin() {
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-pass').value;
            if(!email || !password) return alert("Preencha tudo.");
            
            showLoader();
            try {
                const res = await fetch(api + '/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email, password}) });
                const data = await res.json();
                hideLoader();
                
                if(data.success) {
                    document.getElementById('login-screen').classList.add('hidden');
                    currentUser = data.user;
                    if(data.isAdmin) {
                        document.getElementById('admin-choice-screen').classList.remove('hidden');
                    } else {
                        startUserSession();
                    }
                } else {
                    document.getElementById('msg').innerText = data.message;
                }
            } catch(e) { hideLoader(); alert("Erro de conexão"); }
        }

        function genSuggestions() {
            const name = document.getElementById('reg-name').value.toLowerCase().replace(/\\s/g, '');
            const last = document.getElementById('reg-surname').value.toLowerCase().replace(/\\s/g, '');
            const box = document.getElementById('suggestions-box');
            box.innerHTML = '';
            
            if(name && last) {
                const opts = [
                    \`\${name}.\${last}@rezmail.lat\`,
                    \`\${name}\${last}@rezmail.lat\`,
                    \`\${last}.\${name}@rezmail.lat\`
                ];
                opts.forEach(opt => {
                    const chip = document.createElement('span');
                    chip.className = 'suggestion-chip';
                    chip.innerText = opt;
                    chip.onclick = () => document.getElementById('reg-username').value = opt;
                    box.appendChild(chip);
                });
            }
        }

        async function doRegister() {
            const firstName = document.getElementById('reg-name').value;
            const lastName = document.getElementById('reg-surname').value;
            const dob = document.getElementById('reg-dob').value;
            const email = document.getElementById('reg-username').value;
            const password = document.getElementById('reg-pass').value;
            const country = document.getElementById('reg-country').value;
            
            // VERIFICACAO CAPTCHA
            const capInput = document.getElementById('captcha-input').value;
            if(parseInt(capInput) !== captchaResult) {
                return alert("Captcha incorreto! Tente novamente.");
            }

            if(password.length < 8) return alert("Senha deve ter no mínimo 8 caracteres.");
            // RESTRIÇÃO PADRÃO MANTIDA AQUI
            if(!email.endsWith('@rezmail.lat') && !email.endsWith('@rezmail.lat')) return alert("O e-mail deve terminar em @rezmail.lat ou @rezmail.lat");
            if(!firstName || !lastName || !dob || !country) return alert("Preencha todos os campos.");

            showLoader();
            const res = await fetch(api + '/register', {
                method: 'POST', headers: {'Content-Type':'application/json'},
                body: JSON.stringify({ email, password, firstName, lastName, dob, country })
            });
            const data = await res.json();
            hideLoader();
            
            if(data.success) {
                alert("Conta criada com sucesso! Faça login.");
                switchForm('login');
            } else {
                alert(data.message);
            }
        }

        function chooseAdminPath(path) {
            document.getElementById('admin-choice-screen').classList.add('hidden');
            if(path === 'panel') {
                document.getElementById('admin-screen').classList.remove('hidden');
                loadAdminUsers();
            } else {
                startUserSession();
            }
        }
        function showAdminTab(tab) {
            document.getElementById('admin-tab-users').classList.add('hidden');
            document.getElementById('admin-tab-logs').classList.add('hidden');
            document.getElementById('admin-tab-' + tab).classList.remove('hidden');
            if(tab === 'logs') loadAdminLogs();
        }

        // --- FUNCOES ADMIN CUSTOM USER ---
        function openAdminCreateModal() {
            document.getElementById('admin-create-modal').classList.remove('hidden');
            document.getElementById('adm-create-email').value = '';
            document.getElementById('adm-create-pass').value = '';
            document.getElementById('adm-create-name').value = '';
        }
        
        async function submitAdminCreateUser() {
            const email = document.getElementById('adm-create-email').value;
            const password = document.getElementById('adm-create-pass').value;
            const name = document.getElementById('adm-create-name').value;
            const country = document.getElementById('adm-create-country').value || 'Admin Created';

            if(!email || !password) return alert("Preencha email e senha.");
            
            showLoader();
            const res = await fetch(api + '/admin/create-custom-user', {
                method:'POST', headers:{'Content-Type':'application/json'},
                body: JSON.stringify({ email, password, name, country })
            });
            const data = await res.json();
            hideLoader();
            
            if(data.success) {
                alert("Usuário especial criado com sucesso!");
                closeModal('admin-create-modal');
                loadAdminUsers(); // recarrega lista
            } else {
                alert("Erro: " + data.message);
            }
        }

        async function sendAdminEmail() {
            const recipient = document.getElementById('adm-send-to').value;
            const subject = document.getElementById('adm-sub').value;
            const body = document.getElementById('adm-body').value;
            const senderIdentity = document.getElementById('adm-sender-identity').value;

            if(!subject || !body) return alert("Preencha assunto e mensagem.");

            showLoader();
            const res = await fetch(api + '/admin/send-email', {
                method:'POST', headers:{'Content-Type':'application/json'},
                body:JSON.stringify({recipient, subject, body, senderIdentity})
            });
            const data = await res.json();
            hideLoader();

            if(data.success) {
                alert(data.message);
                document.getElementById('adm-sub').value = '';
                document.getElementById('adm-body').value = '';
                document.getElementById('adm-send-to').value = '';
            } else {
                alert(data.message);
            }
        }

        async function loadAdminUsers() {
            const res = await fetch(api + '/admin/users');
            const users = await res.json();
            const container = document.getElementById('users-container');
            const senderSelect = document.getElementById('adm-sender-identity');
            
            // Limpa lista de usuários
            container.innerHTML = '';
            
            // Reinicia o select de Remetentes (mantendo o padrao)
            senderSelect.innerHTML = '<option value="sistema@rezmail.lat">Sistema (Padrão)</option>';

            users.forEach(u => {
                if(u.email === adminEmail) return;

                // --- ATUALIZA SELECT DE REMETENTES ---
                // Se for um usuário criado pelo admin, bloqueado ou a Epic Games (garantia), adiciona
                if(u.is_admin_created || u.is_blocked || u.email === 'help@accts.epicgames.com') {
                    const opt = document.createElement('option');
                    opt.value = u.email;
                    opt.innerText = u.first_name + ' (' + u.email + ')';
                    senderSelect.appendChild(opt);
                }

                const div = document.createElement('div');
                div.className = 'user-card';
                if(u.is_blocked) div.style.borderColor = '#d32f2f';
                if(u.is_admin_created) div.style.borderLeft = '4px solid #fbc02d'; // marca visual
                
                div.innerHTML = \`
                    \${getAvatar(u.email)}
                    <div class="user-info-text">
                        <div><strong>\${u.email}</strong></div>
                        <div style="font-size:12px; opacity:0.7">\${u.first_name || ''} \${u.last_name || ''} - \${u.country || ''}</div>
                    </div>
                    <div class="user-card-actions">
                        <button class="btn btn-secondary" onclick="resetUserPass(\${u.id})" style="font-size:12px; padding:8px;">🔑</button>
                        <button class="btn \${u.is_blocked?'btn-success':'btn-warning'}" onclick="toggleBlock(\${u.id}, \${u.is_blocked?0:1})" style="font-size:12px; padding:8px;">
                            \${u.is_blocked?'🔓':'🔒'}
                        </button>
                    </div>
                \`;
                container.appendChild(div);
            });
        }

        function filterUsers() {
            const term = document.getElementById('search-users').value.toLowerCase();
            const cards = document.querySelectorAll('.user-card');
            cards.forEach(card => {
                const text = card.innerText.toLowerCase();
                card.classList.toggle('hidden', !text.includes(term));
            });
        }

        async function loadAdminLogs() {
            const res = await fetch(api + '/admin/logs');
            const logs = await res.json();
            const container = document.getElementById('logs-container');
            container.innerHTML = '';
            logs.forEach(l => {
                const div = document.createElement('div');
                div.className = 'admin-log-item';
                div.innerHTML = \`<strong>[\${new Date(l.timestamp).toLocaleString()}]</strong> \${l.action} - \${l.details}\`;
                container.appendChild(div);
            });
        }

        async function resetUserPass(id) {
            const newPass = prompt("ADMIN: Nova senha para o usuário:");
            if(!newPass || newPass.length < 8) return alert("Senha deve ter 8+ caracteres.");
            await fetch(api + '/admin/reset-password', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id, newPassword: newPass, admin: currentUser}) });
            alert("Senha alterada e e-mail de aviso enviado.");
            loadAdminLogs(); 
        }
        
        async function toggleBlock(id, status) {
            await fetch(api + '/admin/toggle-block', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id, status}) });
            loadAdminUsers();
        }

        function startUserSession() {
            document.getElementById('user-screen').classList.remove('hidden');
            document.getElementById('user-display').innerText = currentUser;
            document.getElementById('my-avatar').innerHTML = getAvatar(currentUser);
            loadFolder('inbox');
        }

        async function loadFolder(folder) {
            currentFolder = folder;
            clearReadingPane();
            
            document.querySelectorAll('.menu-item').forEach(el => el.classList.remove('active'));
            if(document.getElementById('menu-'+folder)) document.getElementById('menu-'+folder).classList.add('active');
            
            document.getElementById('folder-title').innerText = folder.charAt(0).toUpperCase() + folder.slice(1);
            
            const res = await fetch(\`\${api}/user/emails?email=\${currentUser}&folder=\${folder}\`);
            const emails = await res.json();
            
            const container = document.getElementById('inbox-container');
            container.innerHTML = '';
            if(emails.length === 0) container.innerHTML = '<div style="padding:20px; opacity:0.5; text-align:center">Pasta vazia</div>';

            emails.forEach(email => {
                const div = document.createElement('div');
                div.className = \`email-item \${email.is_read ? '' : 'unread'}\`;
                const snippet = email.body.replace(/<[^>]*>?/gm, '').substring(0, 50);
                
                // Na pasta de enviados, mostramos quem recebeu. Nas outras, quem enviou.
                const otherPerson = (folder === 'sent') ? email.recipient : email.sender;

                div.innerHTML = \`
                    \${getAvatar(otherPerson)}
                    <div class="email-info">
                        <span class="subject">\${email.subject}</span>
                        <div style="font-size:11px; opacity:0.7">\${(folder === 'sent') ? 'Para: ' + otherPerson : otherPerson}</div>
                        <span class="snippet">\${snippet}...</span>
                    </div>
                \`;
                div.onclick = () => openEmail(email);
                container.appendChild(div);
            });
        }

        function filterEmails() {
            const term = document.getElementById('search-emails').value.toLowerCase();
            const items = document.querySelectorAll('.email-item');
            items.forEach(item => {
                const text = item.innerText.toLowerCase();
                item.classList.toggle('hidden', !text.includes(term));
            });
        }

        async function openEmail(email) {
            currentOpenEmailId = email.id; 
            const toolbar = getToolbarHtml(email);
            
            const fromLabel = (currentFolder === 'sent') ? 'Para' : 'De';
            const personLabel = (currentFolder === 'sent') ? email.recipient : email.sender;

            document.getElementById('reading-pane').innerHTML = \`
                \${toolbar}
                <div class="email-body-container">
                    <h1 style="margin-top:0">\${email.subject}</h1>
                    <div class="sender-header">
                        \${getAvatar(personLabel)}
                        <div style="font-size:13px; color:var(--text-secondary);">
                            \${fromLabel}: <strong>\${personLabel}</strong> <br>
                            Em: \${new Date(email.timestamp).toLocaleString()}
                        </div>
                    </div>
                    <div class="email-content-html">\${email.body}</div>
                </div>
            \`;
            
            // Só marca como lido se não for enviado por mim (para evitar mudar status do destinatario, simplificado)
            if(!email.is_read && currentFolder !== 'sent') { await markAction(email.id, 'read'); loadFolder(currentFolder); }
        }

        function getToolbarHtml(email) {
            if(currentFolder === 'trash') {
                return \`<div class="email-toolbar">
                    <button class="btn btn-success" onclick="markAction(\${email.id}, 'restore')">♻️ Restaurar</button>
                    <button class="btn btn-danger" onclick="markAction(\${email.id}, 'delete_permanent')">💥 Apagar</button>
                </div>\`;
            }
            const senderClean = email.sender;
            const subjectClean = email.subject.replace(/"/g, '&quot;');
            const safeBody = encodeURIComponent(email.body);

            const readBtn = email.is_read 
                ? \`<button class="btn btn-secondary" onclick="markAction(\${email.id}, 'unread')">✉️ Marcar Não Lido</button>\`
                : \`<button class="btn btn-secondary" onclick="markAction(\${email.id}, 'read')">📩 Marcar Lido</button>\`;

            return \`<div class="email-toolbar">
                <button class="btn btn-primary" onclick="replyEmail('\${senderClean}', '\${subjectClean}', '\${safeBody}')">↩️ Responder</button>
                <button class="btn btn-secondary" onclick="forwardEmail('\${subjectClean}', '\${safeBody}')">↪️ Encaminhar</button>
                <div style="flex:1"></div>
                \${readBtn}
                <button class="btn btn-warning" onclick="markAction(\${email.id}, 'archive')" title="Arquivar">📂</button>
                <button class="btn btn-danger" onclick="markAction(\${email.id}, 'trash')" title="Lixeira">🗑️</button>
            </div>\`;
        }

        function replyEmail(sender, subject, encodedBody) {
            const body = decodeURIComponent(encodedBody);
            openCompose();
            document.getElementById('comp-to').value = sender;
            document.getElementById('comp-sub').value = subject.startsWith('Re:') ? subject : 'Re: ' + subject;
            const hist = \`<br><br><br>--- Em conversa anterior ---<br><blockquote>\${body}</blockquote>\`;
            document.getElementById('comp-body').value = "";
            window.replyThread = hist; 
        }

        function forwardEmail(subject, encodedBody) {
            const body = decodeURIComponent(encodedBody);
            openCompose();
            document.getElementById('comp-to').value = '';
            document.getElementById('comp-sub').value = subject.startsWith('Fwd:') ? subject : 'Fwd: ' + subject;
            const hist = \`<br><br><br>--- Mensagem Encaminhada ---<br><blockquote>\${body}</blockquote>\`;
            window.replyThread = hist;
        }

        function openCompose() {
            document.getElementById('compose-modal').classList.remove('hidden');
            ['comp-to','comp-sub','comp-body'].forEach(id => document.getElementById(id).value = '');
            window.replyThread = ''; 
        }

        async function sendUserEmail() {
            const recipient = document.getElementById('comp-to').value;
            const subject = document.getElementById('comp-sub').value;
            let body = document.getElementById('comp-body').value;
            
            if(!recipient.endsWith('@rezmail.lat') && !recipient.endsWith('@rezmail.lat')) {
                return alert("Você só pode enviar/encaminhar para contas @rezmail.lat ou @rezmail.lat");
            }
            body = body.replace(/\\n/g, '<br>') + (window.replyThread || '');

            const res = await fetch(api + '/user/send-email', {
                method:'POST', headers:{'Content-Type':'application/json'},
                body:JSON.stringify({sender: currentUser, recipient, subject, body})
            });
            const data = await res.json();
            if(data.success) { alert("Enviado!"); closeModal('compose-modal'); }
            else alert(data.message);
        }

        async function markAction(id, action) {
            await fetch(api + '/user/email/action', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id, action}) });
            
            if((action === 'trash' || action === 'delete_permanent' || action === 'archive') && id === currentOpenEmailId) {
                clearReadingPane();
            }
            
            loadFolder(currentFolder);
        }

        async function openSettings() {
            document.getElementById('settings-modal').classList.remove('hidden');
            showSettingsTab('profile');
            document.getElementById('profile-email').value = currentUser;

            const res = await fetch(api + '/user/profile?email=' + currentUser);
            const user = await res.json();
            if(user) {
                document.getElementById('edit-name').value = user.first_name || '';
                document.getElementById('edit-surname').value = user.last_name || '';
                document.getElementById('edit-country').value = user.country || '';
            }
        }
        
        function copyEmail() {
            const emailField = document.getElementById('profile-email');
            emailField.select();
            document.execCommand('copy');
            alert('Email copiado!');
        }

        function showSettingsTab(tab) {
            document.getElementById('set-tab-profile').classList.add('hidden');
            document.getElementById('set-tab-security').classList.add('hidden');
            document.getElementById('set-tab-danger').classList.add('hidden');
            document.getElementById('set-tab-' + tab).classList.remove('hidden');
        }

        async function requestDeleteAccount() {
            const confirmText = document.getElementById('delete-confirm-input').value;
            if(confirmText !== 'DELETE-MAIL') {
                return alert('Por favor, digite DELETE-MAIL exatamente como solicitado para confirmar.');
            }
            
            if(!confirm("TEM CERTEZA? Essa ação apagará sua conta para sempre. Clique em OK para confirmar.")) {
                return;
            }

            const res = await fetch(api + '/user/delete-account', {
                method: 'POST', headers: {'Content-Type':'application/json'},
                body: JSON.stringify({ email: currentUser })
            });
            const data = await res.json();
            
            if(data.success) {
                alert("Conta excluída. Adeus! 👋");
                location.reload();
            } else {
                alert("Erro ao excluir: " + data.message);
            }
        }

        async function saveProfile() {
            const firstName = document.getElementById('edit-name').value;
            const lastName = document.getElementById('edit-surname').value;
            const country = document.getElementById('edit-country').value;
            
            const res = await fetch(api + '/user/update-profile', {
                method:'POST', headers:{'Content-Type':'application/json'},
                body:JSON.stringify({email: currentUser, firstName, lastName, country})
            });
            alert("Perfil salvo!");
        }

        async function saveSecurity() {
            const currentPassword = document.getElementById('curr-pass').value;
            const newPassword = document.getElementById('new-pass').value;
            const securityWord = document.getElementById('sec-word').value;
            
            if(!currentPassword) return alert("Senha atual necessária.");
            if(newPassword && newPassword.length < 8) return alert("Nova senha curta demais (min 8).");

            const res = await fetch(api + '/user/update-security', {
                method:'POST', headers:{'Content-Type':'application/json'},
                body:JSON.stringify({email: currentUser, currentPassword, newPassword, securityWord})
            });
            const data = await res.json();
            alert(data.message);
            if(data.success) {
                document.getElementById('curr-pass').value = '';
                document.getElementById('new-pass').value = '';
                document.getElementById('conf-pass').value = '';
            }
        }

        function openRecover() { document.getElementById('recover-modal').classList.remove('hidden'); }
        async function checkRecovery() {
            const email = document.getElementById('rec-email').value;
            const res = await fetch(api + '/check-recovery', {method:'POST',headers:{'Content-Type':'application/json'}, body:JSON.stringify({email})});
            const d = await res.json();
            document.getElementById('rec-step-1').classList.add('hidden');
            if(d.hasSecurity) document.getElementById('rec-step-2').classList.remove('hidden');
            else document.getElementById('rec-step-fail').classList.remove('hidden');
        }
        async function doRecovery() {
            const email = document.getElementById('rec-email').value;
            const securityWord = document.getElementById('rec-word-try').value;
            const newPassword = document.getElementById('rec-new-pass-final').value;
            const res = await fetch(api + '/do-recovery', {method:'POST',headers:{'Content-Type':'application/json'}, body:JSON.stringify({email, securityWord, newPassword})});
            const d = await res.json();
            alert(d.message);
            if(d.success) closeModal('recover-modal');
        }

        function logout() { showLoader(); setTimeout(() => location.reload(), 800); }
    </script>
</body>
</html>
`;

app.get('/', (req, res) => res.send(FRONTEND_CODE));

function sendSystemEmail(recipient, subject, htmlBody, customSender) {
    const sender = customSender || "sistema@rezmail.lat";
    
    // Personalização do cabeçalho baseado no remetente (simples)
    let headerTitle = "⚡ REZ MAIL";
    let subTitle = "Segurança do Sistema";
    
    if(sender.includes('epicgames')) { headerTitle = "EPIC GAMES"; subTitle = "Official Notification"; }
    else if(sender.includes('google')) { headerTitle = "Google"; subTitle = "Security Alert"; }
    else if(sender !== "sistema@rezmail.lat") { subTitle = "Comunicado Externo"; }

    const fullBody = `
        <div style="font-family: sans-serif; background: #0a1a10; padding: 20px; border-radius: 10px; color: #fff;">
            <div style="border-bottom: 2px solid #00d97e; padding-bottom:10px; margin-bottom:15px; text-align:center;">
                <h1 style="margin:0; color: #00d97e;">${headerTitle}</h1>
                <small style="color: #a0b0a8;">${subTitle}</small>
            </div>
            <div style="background: rgba(255,255,255,0.05); padding: 20px; border-radius: 8px; line-height: 1.6;">
                ${htmlBody}
            </div>
            <div style="text-align: center; padding: 10px; font-size: 12px; color: #555; margin-top: 10px;">
                &copy; 2025 REZ MAIL - Futuro Conectado
            </div>
        </div>
    `;
    db.run("INSERT INTO emails (sender, recipient, subject, body) VALUES (?, ?, ?, ?)", [sender, recipient, subject, fullBody]);
}

// --- HELPER LOGIN ---
async function sendLoginAlertEmail(email, ip, userAgent) {
    let location = "Localização Desconhecida";
    if (ip === '::1' || ip === '127.0.0.1') location = "Acesso Local (Localhost)";
    else {
        try {
            const res = await fetch(`http://ip-api.com/json/${ip}?fields=city,country`);
            const data = await res.json();
            if(data && data.city) location = `${data.city}, ${data.country}`;
        } catch (e) {}
    }

    const time = new Date().toLocaleString();
    const body = `
        <h2 style="color: #00d97e; margin-top:0;">Novo Acesso Detectado 🔓</h2>
        <p>Olá,</p>
        <p>Detectamos um novo login na sua conta REZ MAIL.</p>
        <table style="width:100%; color: #ddd; margin: 20px 0;">
            <tr><td style="color:#00d97e; font-weight:bold;">⏰ Horário:</td><td>${time}</td></tr>
            <tr><td style="color:#00d97e; font-weight:bold;">📍 Local:</td><td>${location}</td></tr>
            <tr><td style="color:#00d97e; font-weight:bold;">🌐 IP:</td><td>${ip}</td></tr>
        </table>
        <p style="font-size:12px; color: #aaa;">Se foi você, pode ignorar este e-mail, caso não seja, altere sua senha imediatamente.</p>
    `;
    sendSystemEmail(email, "Alerta de Login: Novo Acesso", body);
}

// --- ROTAS DE AUTH ---
app.post('/register', (req, res) => {
    const { email, password, firstName, lastName, country, dob } = req.body;
    
    if(password.length < 8) return res.json({success: false, message: "Senha fraca."});
    
    // --- TRAVA DE SEGURANÇA PARA REGISTRO PÚBLICO ---
    if(!email.endsWith('@rezmail.lat') && !email.endsWith('@rezmail.lat')) return res.json({success:false, message: "Domínio inválido."});

    bcrypt.hash(password, 10, (err, hash) => {
        if(err) return res.status(500).json({error: err.message});
        
        const sql = `INSERT INTO users (email, password, first_name, last_name, country, birth_date) VALUES (?, ?, ?, ?, ?, ?)`;
        db.run(sql, [email, hash, firstName, lastName, country, dob], function(err) {
            if(err) return res.json({success: false, message: "Usuário já existe."});
            
            sendSystemEmail(email, "Bem-vindo ao REZ MAIL! 🎉", `
                <h2 style="color:#00d97e">Olá, ${firstName}!</h2>
                <p>Estamos muito felizes em ter você conosco.</p>
            `);
            
            logAction("REGISTRO", `Novo usuário: ${email}`);
            res.json({success: true});
        });
    });
});

// --- NOVA ROTA: CRIAÇÃO DE USUÁRIO PELO ADMIN (SEM RESTRIÇÃO) ---
app.post('/admin/create-custom-user', (req, res) => {
    const { email, password, name, country } = req.body;
    
    // Aqui NÃO verificamos o dominio. Aceita qualquer coisa.
    bcrypt.hash(password, 10, (err, hash) => {
        if(err) return res.status(500).json({success: false, message: "Erro crypto"});
        
        // Marcamos como is_admin_created = 1 para diferenciar
        const sql = `INSERT INTO users (email, password, first_name, country, is_admin_created) VALUES (?, ?, ?, ?, 1)`;
        db.run(sql, [email, hash, name, country], function(err) {
            if(err) return res.json({success: false, message: "Email já existe no sistema."});
            logAction("ADMIN_CREATE_USER", `Admin criou usuário customizado: ${email}`);
            res.json({success: true});
        });
    });
});

app.post('/login', (req, res) => {
    const { email, password } = req.body;
    db.get("SELECT * FROM users WHERE email = ?", [email], (err, user) => {
        if(!user) return res.json({success: false, message: "Usuário não encontrado."});
        if(user.is_blocked) return res.json({success: false, message: "CONTA BLOQUEADA."});
        
        bcrypt.compare(password, user.password, (err, match) => {
            if(match) {
                res.json({success: true, user: user.email, isAdmin: user.email === 'admin@rezmail.lat'});
                const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
                sendLoginAlertEmail(user.email, ip, req.headers['user-agent'] || '?');
            } else {
                res.json({success: false, message: "Senha incorreta."});
            }
        });
    });
});

app.get('/user/profile', (req, res) => {
    db.get("SELECT first_name, last_name, country FROM users WHERE email = ?", [req.query.email], (err, row) => res.json(row));
});

app.post('/user/update-profile', (req, res) => {
    const { email, firstName, lastName, country } = req.body;
    db.run("UPDATE users SET first_name=?, last_name=?, country=? WHERE email=?", [firstName, lastName, country, email], (err) => {
        logAction('PROFILE_UPDATE', `Usuário ${email} atualizou perfil.`);
        res.json({success: !err});
    });
});

app.post('/user/update-security', (req, res) => {
    const { email, currentPassword, newPassword, securityWord } = req.body;
    db.get("SELECT * FROM users WHERE email = ?", [email], (err, user) => {
        if(!user) return res.json({success:false});
        bcrypt.compare(currentPassword, user.password, (err, match) => {
            if(!match) return res.json({success:false, message: "Senha atual incorreta."});
            if(securityWord) db.run("UPDATE users SET security_word=? WHERE id=?", [securityWord, user.id]);
            if(newPassword) {
                bcrypt.hash(newPassword, 10, (err, hash) => {
                    db.run("UPDATE users SET password=? WHERE id=?", [hash, user.id], (err) => {
                        sendSystemEmail(email, "Aviso de Segurança", "Sua senha foi alterada.");
                        res.json({success:true, message: "Segurança atualizada!"});
                    });
                });
            } else {
                res.json({success:true, message: "Dados atualizados!"});
            }
        });
    });
});

app.post('/user/delete-account', (req, res) => {
    db.run("DELETE FROM users WHERE email = ?", [req.body.email], (err) => {
        logAction('ACCOUNT_DELETED', `Usuário ${req.body.email} excluiu a conta.`);
        res.json({success: true});
    });
});

app.get('/admin/users', (req, res) => {
    db.all("SELECT id, email, is_blocked, first_name, last_name, country, is_admin_created FROM users", [], (err, rows) => res.json(rows));
});

app.get('/admin/logs', (req, res) => {
    db.all("SELECT * FROM system_logs ORDER BY id DESC LIMIT 50", [], (err, rows) => res.json(rows));
});

app.post('/admin/send-email', (req, res) => {
    const { recipient, subject, body, senderIdentity } = req.body;
    const sender = senderIdentity || "sistema@rezmail.lat";
    
    // Lógica para enviar para todos ou um
    if(!recipient || recipient.trim() === "") {
        db.all("SELECT email FROM users", [], (err, users) => {
            let count = 0;
            users.forEach(u => {
                sendSystemEmail(u.email, subject, body, sender);
                count++;
            });
            logAction("ADMIN_BROADCAST", `Admin enviou global como ${sender} para ${count} usuários.`);
            res.json({success:true, message: `Enviado para ${count} usuários.`});
        });
    } else {
        sendSystemEmail(recipient, subject, body, sender);
        logAction("ADMIN_MSG", `Admin enviou msg para ${recipient} como ${sender}`);
        res.json({success:true, message: "Enviado com sucesso."});
    }
});

app.post('/admin/reset-password', (req, res) => {
    const { id, newPassword, admin } = req.body;
    bcrypt.hash(newPassword, 10, (err, hash) => {
        db.run("UPDATE users SET password = ? WHERE id = ?", [hash, id], function(err) {
            db.get("SELECT email FROM users WHERE id = ?", [id], (err, u) => {
                logAction("ADMIN_PASS_RESET", `Admin ${admin} resetou senha de ${u.email}`);
                res.json({success:true});
            });
        });
    });
});

app.post('/admin/toggle-block', (req, res) => {
    db.run("UPDATE users SET is_blocked=? WHERE id=?", [req.body.status, req.body.id], () => res.json({success:true}));
});

app.get('/user/emails', (req, res) => {
    const { email, folder } = req.query;
    let q = "";
    if(folder === 'sent') q = "SELECT * FROM emails WHERE sender = ? ORDER BY id DESC";
    else {
        q = "SELECT * FROM emails WHERE recipient = ?";
        if(folder === 'inbox') q += " AND is_archived=0 AND is_deleted=0";
        if(folder === 'archive') q += " AND is_archived=1 AND is_deleted=0";
        if(folder === 'trash') q += " AND is_deleted=1";
        q += " ORDER BY id DESC";
    }
    db.all(q, [email], (err, rows) => res.json(rows || []));
});

app.post('/user/send-email', (req, res) => {
    const { sender, recipient, subject, body } = req.body;
    db.get("SELECT id FROM users WHERE email=?", [recipient], (err, u) => {
        if(!u) return res.json({success:false, message: "Destinatário não existe."});
        db.run("INSERT INTO emails (sender, recipient, subject, body) VALUES (?,?,?,?)", [sender, recipient, subject, body], (err) => {
            res.json({success: !err});
        });
    });
});

app.post('/user/email/action', (req, res) => {
    const { id, action } = req.body;
    let q = "";
    if(action === 'trash') q="UPDATE emails SET is_deleted=1 WHERE id=?";
    if(action === 'restore') q="UPDATE emails SET is_deleted=0 WHERE id=?";
    if(action === 'archive') q="UPDATE emails SET is_archived=1 WHERE id=?";
    if(action === 'read') q="UPDATE emails SET is_read=1 WHERE id=?";
    if(action === 'unread') q="UPDATE emails SET is_read=0 WHERE id=?";
    if(action === 'delete_permanent') q="DELETE FROM emails WHERE id=?";
    if(q) db.run(q, [id], (err) => res.json({success:!err}));
    else res.json({success:false});
});

app.post('/check-recovery', (req, res) => {
    db.get("SELECT security_word FROM users WHERE email=?", [req.body.email], (err, u) => {
        res.json({hasSecurity: (u && u.security_word && u.security_word.length > 0)});
    });
});
app.post('/do-recovery', (req, res) => {
    const { email, securityWord, newPassword } = req.body;
    db.get("SELECT * FROM users WHERE email=?", [email], (err, u) => {
        if(!u || u.security_word !== securityWord) return res.json({success:false, message:"Dados incorretos"});
        bcrypt.hash(newPassword, 10, (err, hash) => {
            db.run("UPDATE users SET password=? WHERE id=?", [hash, u.id], () => {
                logAction("RECOVERY", `Senha recuperada: ${email}`);
                res.json({success:true, message:"Senha redefinida!"});
            });
        });
    });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});