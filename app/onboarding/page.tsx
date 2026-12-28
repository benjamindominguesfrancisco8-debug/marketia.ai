import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/onboarding-form";
import { requireAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
export default async function OnboardingPage(){const user=await requireAuthenticatedUser();const supabase=await createClient();const {data:memberships}=await supabase.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1);if(memberships?.length)redirect("/dashboard");
 return <main className="onboarding-shell"><header className="onboarding-header"><a className="brand" href="/"><span className="brand-symbol">M<span>.</span></span><span className="brand-name">MARKETIA<span>.AI</span></span></a><span className="onboarding-step">CONFIGURAÇÃO INICIAL · ETAPA 1 DE 1</span></header>
 <section className="onboarding-content"><span className="section-kicker">VAMOS COMEÇAR PELO CONTEXTO</span><h1>Conheça a sua empresa.<br/><span>Vamos traçar uma direção.</span></h1><p className="onboarding-intro">Responda algumas perguntas para criar seu espaço de trabalho. Essas informações serão a base do planejamento e das recomendações da MARKETIA.AI.</p><OnboardingForm/></section></main>;
}
