"use client";

import { useState } from "react";

const amounts = [5, 10, 20, 50, 100];

export default function SupportPage() {
  const [amount, setAmount] = useState(10);
  const [copied, setCopied] = useState(false);
  const pixKey = process.env.NEXT_PUBLIC_MARKETIA_PIX_KEY || "";

  async function copyPixKey() {
    if (!pixKey) return;
    try {
      await navigator.clipboard.writeText(pixKey);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className="support-page">
      <a className="support-back" href="/dashboard">← Voltar ao painel</a>
      <section className="support-card">
        <div className="support-eyebrow">APOIO VOLUNTÁRIO</div>
        <div className="support-mark" aria-hidden="true">✳</div>
        <h1>Apoie a <span>MARKETIA.AI</span></h1>
        <p className="support-lead">Ajude a manter e desenvolver uma plataforma de inteligência de marketing cada vez mais útil.</p>
        <div className="support-purpose">
          <strong>Para que serve sua contribuição?</strong>
          <p>O apoio ajuda com desenvolvimento, infraestrutura, testes e melhorias da plataforma. A contribuição é voluntária e não compra créditos nem garante funcionalidades específicas.</p>
        </div>
        <div className="support-amount-label">Escolha um valor de contribuição</div>
        <div className="support-amounts">
          {amounts.map((value) => (
            <button key={value} type="button" className={amount === value ? "support-amount selected" : "support-amount"} onClick={() => setAmount(value)} aria-pressed={amount === value}>
              R$ {value}
            </button>
          ))}
        </div>
        {pixKey ? (
          <div className="support-payment">
            <p>Valor selecionado: <strong>R$ {amount},00</strong></p>
            <div className="support-pix-key"><span>{pixKey}</span></div>
            <button type="button" className="support-copy" onClick={copyPixKey}>{copied ? "Chave copiada" : "Copiar chave Pix"}</button>
            <p className="support-small">Abra o aplicativo do seu banco, confira o nome do destinatário e informe o valor escolhido antes de confirmar. Nunca faça uma transferência se os dados do destinatário não corresponderem ao responsável oficial pela MARKETIA.AI.</p>
          </div>
        ) : (
          <div className="support-unavailable">
            <strong>Pix ainda não configurado</strong>
            <p>A página de apoio já está preparada. O recebimento será habilitado quando a chave Pix oficial, pertencente ao responsável legal pela operação, for configurada com segurança.</p>
          </div>
        )}
        <p className="support-disclaimer">Contribuição espontânea. Não é uma compra, assinatura ou investimento. Não informe senhas, códigos bancários ou dados de cartão nesta página.</p>
      </section>
      <footer className="support-footer">MARKETIA.AI · Obrigado por apoiar o projeto</footer>
    </main>
  );
}
