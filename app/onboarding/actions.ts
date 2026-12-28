"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { requireAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
const schema=z.object({businessName:z.string().trim().min(2).max(120),segment:z.string().trim().min(2).max(100),companySize:z.enum(["solo","micro","small","medium","large"]),audience:z.string().trim().min(10).max(1200),mainGoal:z.enum(["more_sales","brand_awareness","leads","retention","organization","other"]),mainChallenge:z.string().trim().min(10).max(1200)});
export type OnboardingState={error?:string};
export async function createOrganizationAction(_previous:OnboardingState,formData:FormData):Promise<OnboardingState>{
 const user=await requireAuthenticatedUser();const parsed=schema.safeParse({businessName:formData.get("businessName"),segment:formData.get("segment"),companySize:formData.get("companySize"),audience:formData.get("audience"),mainGoal:formData.get("mainGoal"),mainChallenge:formData.get("mainChallenge")});
 if(!parsed.success)return {error:"Confira os campos. Algumas respostas estão incompletas."};
 const supabase=await createClient();const {data:organizationId,error:createError}=await supabase.rpc("create_organization",{p_name:parsed.data.businessName});
 if(createError||!organizationId){console.error("create_organization failed",createError?.message);return {error:"Não foi possível criar seu espaço. Confira se o banco foi configurado."};}
 const {error:profileError}=await supabase.from("business_profiles").insert({organization_id:organizationId,segment:parsed.data.segment,company_size:parsed.data.companySize,target_audience:parsed.data.audience,primary_goal:parsed.data.mainGoal,main_challenge:parsed.data.mainChallenge,created_by:user.id});
 if(profileError){console.error("business profile insert failed",profileError.message);return {error:"O espaço foi criado, mas não conseguimos salvar o diagnóstico. Tente novamente no painel."};}
 redirect("/dashboard");
}
