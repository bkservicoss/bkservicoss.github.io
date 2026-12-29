// Login e primeiro acesso (instalação do administrador).
import { sb, esc, texto, chamar, loginParaEmail, aviso, aoEnviar } from '../nucleo.js';

export function mostrar(raiz, modo, aoEntrar) {
  const instalar = modo === 'instalar';
  raiz.innerHTML = `
  <div class="login">
    <main>
      <img src="img/logo.png" alt="BK Serviços & Sistemas" style="width:260px;height:auto">
      <div style="text-align:center;display:flex;flex-direction:column;gap:6px">
        <h1 style="font-size:24px">${instalar ? 'PRIMEIRO ACESSO' : esc(texto('login_titulo', 'ÁREA DA EMPRESA DE IA'))}</h1>
        <p style="margin:0;color:#5E5850">${instalar ? 'Crie o usuário administrador com o código de instalação.' : esc(texto('login_subtitulo', 'Entre com seu usuário e senha.'))}</p>
      </div>
      <div style="width:100%;height:1px;background:#E6DED3"></div>
      <form id="f" autocomplete="on">
        ${instalar ? `
        <label class="campo">CÓDIGO DE INSTALAÇÃO<input name="codigo" required autocomplete="off"></label>
        <label class="campo">SEU NOME<input name="nome" required maxlength="80"></label>` : ''}
        <label class="campo">USUÁRIO<input name="login" required autocomplete="username" placeholder="seu.usuario"></label>
        <label class="campo">SENHA<input name="senha" type="password" required autocomplete="${instalar ? 'new-password' : 'current-password'}" minlength="${instalar ? 8 : 1}"></label>
        <button class="btn principal" type="submit">${instalar ? 'CRIAR ADMINISTRADOR' : 'ENTRAR'}</button>
        <p class="aviso" style="text-align:center">${instalar ? '<a href="#/login" style="color:#A85400">Voltar ao login</a>' : esc(texto('login_rodape', 'Acesso liberado pela administração da BK Serviços & Sistemas.'))}</p>
        <p class="aviso" style="text-align:center;margin-top:-6px"><a href="../" style="color:#A85400">← Voltar ao site da BK Serviços & Sistemas</a></p>
      </form>
    </main>
    <footer class="sub" style="display:flex;gap:18px;flex-wrap:wrap;justify-content:center">
      <span>${esc(texto('rodape', 'BK Serviços & Sistemas · Serviços, Sistemas e Soluções Tecnológicas'))}</span>
      ${instalar ? '' : '<a href="#/instalar" style="color:#B8B0A6">Primeiro acesso</a>'}
    </footer>
  </div>`;

  aoEnviar(raiz.querySelector('#f'), async (dados) => {
    const login = String(dados.get('login') || '').trim().toLowerCase();
    const senha = String(dados.get('senha') || '');
    try {
      if (instalar) {
        await chamar('admin', { acao: 'primeiro_admin', codigo: dados.get('codigo').trim(), nome: dados.get('nome'), login, senha });
        aviso('Administrador criado. Entrando…');
      }
      const { error } = await sb.auth.signInWithPassword({ email: loginParaEmail(login), password: senha });
      if (error) throw new Error(/invalid/i.test(error.message) ? 'Usuário ou senha incorretos.' : error.message);
      await aoEntrar();
    } catch (e) {
      aviso(e.message, true);
    }
  });
  raiz.querySelector('input').focus();
}
