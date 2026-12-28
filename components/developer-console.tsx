"use client";
import { useState } from "react";

export default function DeveloperConsole() {
  const [code,setCode]=useState("");
  const [expires,setExpires]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function generate() {
    setBusy(true);setError("");setCode("");
    try {
      const response=await fetch("/api/developer/codes",{method:"POST"});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Falha ao gerar código.");
      setCode(data.code);setExpires(data.expiresAt);
    } catch(cause) {setError(cause instanceof Error?cause.message:"Falha ao gerar código.");}
    finally {setBusy(false);}
  }
  async function copy() { if(code) await navigator.clipboard.writeText(code); }
  return <section className="developer-console"><span className="section-kicker">MARKETIA.AI · CONTROLE INTERNO</span><h1>Console do desenvolvedor</h1><p>Gere códigos individuais para liberar os recursos premium de uma organização. Cada código só pode ser utilizado uma vez e expira após 24 horas.</p>
    <div className="developer-code-panel"><h2>Código de acesso especial</h2><p>O código é exibido somente nesta tela. Guarde-o e compartilhe apenas com o destinatário autorizado.</p>
      <button className="primary-button" type="button" disabled={busy} onClick={()=>void generate()}>{busy?"Gerando…":"Gerar código de uso único"}</button>
      {code && <div className="developer-code-result"><code>{code}</code><button type="button" onClick={()=>void copy()}>Copiar código</button><small>Expira em {new Date(expires).toLocaleString("pt-BR")}</small></div>}
      {error && <p className="form-message error" role="alert">{error}</p>}
    </div>
  </section>;
}
