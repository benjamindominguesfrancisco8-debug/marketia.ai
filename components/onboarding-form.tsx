"use client";
import { useActionState } from "react";
import { createOrganizationAction,type OnboardingState } from "@/app/onboarding/actions";
const initialState:OnboardingState={};
export function OnboardingForm(){const [state,action,pending]=useActionState(createOrganizationAction,initialState);
 return <form action={action} className="onboarding-form"><div className="form-grid">
 <label>Nome do negócio<input name="businessName" placeholder="Ex.: Estúdio Aurora" minLength={2} maxLength={120} required/></label><label>Área de atuação<input name="segment" placeholder="Ex.: alimentação, moda, serviços..." minLength={2} maxLength={100} required/></label>
 <label>Porte atual<select name="companySize" defaultValue="solo" required><option value="solo">Trabalho individual</option><option value="micro">Microempresa</option><option value="small">Pequena empresa</option><option value="medium">Média empresa</option><option value="large">Grande empresa</option></select></label>
 <label>Principal objetivo<select name="mainGoal" defaultValue="more_sales" required><option value="more_sales">Aumentar vendas</option><option value="brand_awareness">Fortalecer a marca</option><option value="leads">Conquistar clientes interessados</option><option value="retention">Fidelizar clientes</option><option value="organization">Organizar o marketing</option><option value="other">Outro objetivo</option></select></label>
 <label className="full-field">Quem é o público que você deseja alcançar?<textarea name="audience" placeholder="Descreva clientes, interesses e necessidades..." minLength={10} maxLength={1200} rows={4} required/></label>
 <label className="full-field">Qual é o maior desafio do seu marketing hoje?<textarea name="mainChallenge" placeholder="Conte o que está difícil e o que gostaria de melhorar..." minLength={10} maxLength={1200} rows={4} required/></label></div>
 {state.error&&<p className="form-message error" role="alert">{state.error}</p>}<div className="onboarding-submit-row"><p>Você poderá atualizar essas informações depois.</p><button className="primary-button" type="submit" disabled={pending}>{pending?"Criando espaço...":"Criar meu espaço de trabalho"} <span>↗</span></button></div></form>;
}
