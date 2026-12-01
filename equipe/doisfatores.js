// Confirmação em duas etapas (TOTP do Supabase) para ações sensíveis da Área da Equipe.
// No aplicativo autenticador a entrada aparece como "BK Serviços & Sistemas · Equipe" (padrão de nomes da BK Serviços).
import { sb, esc } from './nucleo.js';

export const EMISSOR = 'BK Serviços & Sistemas · Equipe';

function janela(conteudo) {
  const fundo = document.createElement('div');
  fundo.className = 'modal-fundo';
  fundo.innerHTML = `<div class="modal perg" role="dialog" aria-modal="true" aria-labelledby="modal-titulo">${conteudo}</div>`;
  document.body.appendChild(fundo);
  return fundo;
}

/**
 * Pede o código do autenticador e eleva a sessão para aal2.
 * Na primeira vez, mostra o QR code para cadastrar a entrada "BK Serviços & Sistemas · Equipe".
 * Resolve true se confirmado, false se a pessoa cancelar.
 */
export async function confirmarDoisFatores(motivo) {
  const { data: nivel } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (nivel?.currentLevel === 'aal2') return true;

  const { data: fatores, error } = await sb.auth.mfa.listFactors();
  if (error) throw error;
  let fator = (fatores?.totp || []).find((f) => f.status === 'verified');
  let cadastro = null;
  if (!fator) {
    for (const f of (fatores?.all || []).filter((x) => x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id });
    const { data, error: e } = await sb.auth.mfa.enroll({ factorType: 'totp', issuer: EMISSOR, friendlyName: `${EMISSOR} ${new Date().toISOString().slice(0, 10)}` });
    if (e) throw new Error(`Não foi possível iniciar o autenticador: ${e.message}`);
    cadastro = data;
    fator = data;
  }

  return new Promise((resolver) => {
    const fundo = janela(`
      <div class="faixa" id="modal-titulo">${cadastro ? 'ATIVAR O AUTENTICADOR BK SERVIÇOS' : 'CONFIRME COM O AUTENTICADOR'}</div>
      <form class="corpo" id="form-2fa" autocomplete="off">
        <p style="margin:0">${esc(motivo)}</p>
        ${cadastro ? `
          <p class="aviso" style="margin:0">Primeira vez: no Google Authenticator, Microsoft Authenticator ou similar, toque em <strong>+</strong> e leia o QR code. A entrada vai aparecer como <strong>${esc(EMISSOR)}</strong>.</p>
          <img src="${cadastro.totp.qr_code}" alt="QR code para cadastrar o autenticador" style="width:200px;height:200px;align-self:center;background:#fff;padding:8px;border-radius:6px">
          <details><summary>Não consegue ler o QR code?</summary><p class="aviso">Digite esta chave no aplicativo:</p><code style="word-break:break-all">${esc(cadastro.totp.secret)}</code></details>` : ''}
        <label class="campo">CÓDIGO DE 6 DÍGITOS<input id="codigo-2fa" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="one-time-code" style="font-size:24px;letter-spacing:8px;text-align:center"></label>
        <p class="ruim" id="erro-2fa" role="alert" style="margin:0"></p>
        <div style="display:flex;gap:10px;justify-content:flex-end">
          <button type="button" class="btn" id="cancelar-2fa">CANCELAR</button>
          <button class="btn principal" id="ok-2fa">CONFIRMAR</button>
        </div>
      </form>`);
    const campo = fundo.querySelector('#codigo-2fa');
    const erro = fundo.querySelector('#erro-2fa');
    const fechar = (ok) => { fundo.remove(); resolver(ok); };
    campo.focus();
    fundo.querySelector('#cancelar-2fa').onclick = async () => {
      if (cadastro) await sb.auth.mfa.unenroll({ factorId: cadastro.id }).catch(() => {});
      fechar(false);
    };
    fundo.addEventListener('keydown', (e) => { if (e.key === 'Escape') fundo.querySelector('#cancelar-2fa').click(); });
    fundo.querySelector('#form-2fa').addEventListener('submit', async (e) => {
      e.preventDefault();
      const codigo = campo.value.replace(/\D/g, '');
      if (codigo.length !== 6) { erro.textContent = 'Digite os 6 números do aplicativo.'; return; }
      const bt = fundo.querySelector('#ok-2fa');
      bt.disabled = true; erro.textContent = '';
      const { error: e2 } = await sb.auth.mfa.challengeAndVerify({ factorId: fator.id, code: codigo });
      if (e2) { erro.textContent = 'Código incorreto ou expirado. Use o código que está aparecendo agora.'; bt.disabled = false; campo.select(); return; }
      fechar(true);
    });
  });
}
